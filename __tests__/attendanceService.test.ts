import {
  clearAllData,
  getAttendanceRecords,
  getSettings,
  saveSettings,
} from '../src/services/storage';
import {
  addClassSchedule,
  addExtraClassForDate,
  buildSemesterExportReport,
  calculateAttendanceStatus,
  calculateClassesToTarget,
  calculateCourseStats,
  calculateOverallStats,
  closeAndStartNewSemester,
  deleteClassSchedule,
  deleteDaysOffBatch,
  ensureActiveSemester,
  formatTimeDisplay,
  formatTimeRange,
  addDayOff,
  getMissedClasses,
  getTodaySchedule,
  groupConsecutiveDaysOff,
  markAttendance,
  toggleCancelClassForDate,
  updateClassSchedule,
} from '../src/services/attendanceService';

describe('attendanceService', () => {
  beforeEach(() => {
    clearAllData();
  });

  test('appearance preference defaults to system and persists user selection', () => {
    expect(getSettings().appearanceMode).toBe('system');

    saveSettings({
      attendanceThreshold: 80,
      currentSemesterId: '',
      appearanceMode: 'dark',
    });

    expect(getSettings().appearanceMode).toBe('dark');
  });

  test('formatTimeDisplay formats 24-hour times to 12-hour AM/PM', () => {
    expect(formatTimeDisplay('00:05')).toBe('12:05 AM');
    expect(formatTimeDisplay('09:30')).toBe('9:30 AM');
    expect(formatTimeDisplay('12:00')).toBe('12:00 PM');
    expect(formatTimeDisplay('15:45')).toBe('3:45 PM');
  });

  test('calculateAttendanceStatus handles unmarked, below, warning, and ok states', () => {
    expect(calculateAttendanceStatus(null, 75)).toBe('unmarked');
    expect(calculateAttendanceStatus(74, 75)).toBe('below-threshold');
    expect(calculateAttendanceStatus(75, 75)).toBe('warning');
    expect(calculateAttendanceStatus(79, 75)).toBe('warning');
    expect(calculateAttendanceStatus(80, 75)).toBe('ok');
  });

  test('class duration and recovery estimates use explicit attendance records', () => {
    expect(formatTimeRange('09:00', 60)).toContain('9:00');
    expect(formatTimeRange('23:30', 90)).toContain('1:00');
    expect(calculateClassesToTarget(2, 1, 75)).toBe(1);
    expect(calculateClassesToTarget(5, 3, 75)).toBe(4);
    expect(calculateClassesToTarget(3, 0, 75)).toBe(0);
    expect(calculateClassesToTarget(0, 1, 100)).toBeNull();
  });

  test('uses the saved class duration and reports missed makeup classes', () => {
    saveSettings({
      ...getSettings(),
      classDurationMinutes: 90,
    });
    const schedules = addClassSchedule({
      courseName: 'Chemistry',
      teacherName: '',
      time: '10:00',
      dayOfWeek: 1,
      totalClasses: 0,
    });
    expect(schedules[0].durationMinutes).toBe(90);

    const overrides = addExtraClassForDate(
      '2026-12-07',
      'Lab session',
      'Dr. Kim',
      '11:00',
      45,
    );
    const records = markAttendance(
      overrides[0].classId,
      '2026-12-07',
      'missed',
    );
    const missed = getMissedClasses([], records, overrides);

    expect(missed).toHaveLength(1);
    expect(missed[0]).toMatchObject({
      courseName: 'Lab session',
      date: '2026-12-07',
      durationMinutes: 45,
      time: '11:00',
    });
    expect(
      calculateOverallStats([], records, 75, overrides).byCourse[0]
        .missedCount,
    ).toBe(1);
  });

  test('CRUD class schedules and markAttendance compute accurate course stats', () => {
    ensureActiveSemester();
    // 2026-12-07 is a Monday (dayOfWeek = 1)
    let schedules = addClassSchedule({
      courseName: 'Mathematics',
      teacherName: 'Prof. Euler',
      time: '09:00',
      dayOfWeek: 1,
      totalClasses: 40,
    });
    expect(schedules).toHaveLength(1);

    // Add second slot for same course on Wednesday (dayOfWeek = 3)
    schedules = addClassSchedule({
      courseName: 'Mathematics',
      teacherName: 'Prof. Euler',
      time: '11:00',
      dayOfWeek: 3,
      totalClasses: 40,
    });
    expect(schedules).toHaveLength(2);

    const monId = schedules[0].id;
    const wedId = schedules[1].id;

    markAttendance(monId, '2026-12-07', 'attended');
    markAttendance(wedId, '2026-12-09', 'attended');
    markAttendance(monId, '2026-12-14', 'missed');

    let todayItems = getTodaySchedule(
      '2026-12-07',
      schedules,
      [],
      markAttendance(monId, '2026-12-07', 'attended'),
      75,
    );
    expect(todayItems).toHaveLength(1);
    expect(todayItems[0].attendanceStatus).toBe('attended');
    // 2 attended out of 3 total marked across both Mathematics slots = 67%
    expect(todayItems[0].stats.percentage).toBe(67);
    expect(todayItems[0].stats.status).toBe('below-threshold');
    expect(todayItems[0].stats.plannedTotal).toBe(80);

    // Unmark attendance
    const updatedRecords = markAttendance(monId, '2026-12-07', null);
    todayItems = getTodaySchedule(
      '2026-12-07',
      schedules,
      [],
      updatedRecords,
      75,
    );
    expect(todayItems[0].attendanceStatus).toBeNull();
    expect(todayItems[0].stats.attendedCount).toBe(1);
    expect(todayItems[0].stats.missedCount).toBe(1);
    expect(todayItems[0].stats.percentage).toBe(50);

    // Update and delete schedule
    const renamed = updateClassSchedule({
      ...schedules[0],
      courseName: 'Linear Algebra',
    });
    expect(renamed[0].courseName).toBe('Linear Algebra');

    const remaining = deleteClassSchedule(monId);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(wedId);
  });

  test('daily overrides support extra makeup classes and cancelling/restoring classes', () => {
    ensureActiveSemester();
    // 2026-12-08 is Tuesday (dayOfWeek = 2)
    const schedules = addClassSchedule({
      courseName: 'Physics',
      teacherName: 'Dr. Bohr',
      time: '10:00',
      dayOfWeek: 2,
      totalClasses: 30,
    });
    const physicsId = schedules[0].id;

    let overrides = addExtraClassForDate(
      '2026-12-08',
      'Physics Lab',
      'Dr. Curie',
      '14:00',
    );
    let items = getTodaySchedule('2026-12-08', schedules, overrides, [], 75);
    expect(items).toHaveLength(2);
    expect(items[0].courseName).toBe('Physics');
    expect(items[1].courseName).toBe('Physics Lab');
    expect(items[1].isExtraClass).toBe(true);

    // Cancel Physics on 2026-12-08
    markAttendance(physicsId, '2026-12-08', 'attended');
    overrides = toggleCancelClassForDate('2026-12-08', physicsId);
    items = getTodaySchedule('2026-12-08', schedules, overrides, [], 75);
    expect(items[0].isCancelled).toBe(true);
    expect(items[0].attendanceStatus).toBeNull();

    // Restore Physics on 2026-12-08
    overrides = toggleCancelClassForDate('2026-12-08', physicsId);
    items = getTodaySchedule('2026-12-08', schedules, overrides, [], 75);
    expect(items[0].isCancelled).toBe(false);
  });

  test('day off cancels scheduled classes without retaining attendance marks', () => {
    ensureActiveSemester();
    const schedules = addClassSchedule({
      courseName: 'Chemistry',
      teacherName: '',
      time: '10:00',
      dayOfWeek: 1,
      totalClasses: 20,
    });
    const classId = schedules[0].id;
    markAttendance(classId, '2026-12-07', 'attended');

    addDayOff({ kind: 'date', date: '2026-12-07', label: 'Holiday' });

    const items = getTodaySchedule('2026-12-07', schedules, [], [], 75);
    expect(items).toHaveLength(1);
    expect(items[0].isCancelled).toBe(true);
    expect(items[0].isDayOff).toBe(true);
    expect(items[0].attendanceStatus).toBeNull();
    expect(calculateOverallStats(schedules, [], 75).markedCount).toBe(0);
  });

  test('recurring days off start on the selected date and preserve earlier records', () => {
    ensureActiveSemester();
    const schedules = addClassSchedule({
      courseName: 'Biology',
      teacherName: '',
      time: '11:00',
      dayOfWeek: 1,
      totalClasses: 20,
    });
    const classId = schedules[0].id;
    markAttendance(classId, '2026-11-30', 'attended');
    markAttendance(classId, '2026-12-07', 'missed');

    addDayOff({
      kind: 'weekday',
      dayOfWeek: 1,
      startsOn: '2026-12-07',
    });

    const olderItems = getTodaySchedule('2026-11-30', schedules, [], [], 75);
    const dayOffItems = getTodaySchedule('2026-12-07', schedules, [], [], 75);
    expect(olderItems[0].isDayOff).toBe(false);
    expect(dayOffItems[0].isDayOff).toBe(true);
    expect(calculateOverallStats(schedules, getAttendanceRecords(), 75).markedCount).toBe(1);
  });

  test('closeAndStartNewSemester archives previous semester and builds export report', () => {
    saveSettings({ attendanceThreshold: 80, currentSemesterId: '' });
    const firstSem = ensureActiveSemester();
    const schedules = addClassSchedule({
      courseName: 'Algorithms',
      teacherName: 'Prof. Knuth',
      time: '09:00',
      dayOfWeek: 1,
      totalClasses: 20,
    });
    markAttendance(schedules[0].id, '2026-12-07', 'attended');

    const { archived, next } = closeAndStartNewSemester('Spring 2027');
    expect(archived.id).toBe(firstSem.id);
    expect(archived.classSchedules).toHaveLength(1);
    expect(archived.attendanceRecords).toHaveLength(1);
    expect(next.name).toBe('Spring 2027');
    expect(getSettings().currentSemesterId).toBe(next.id);

    const report = buildSemesterExportReport(archived, 80);
    expect(report).toContain('Algorithms: 100% (1/1 attended)');
    expect(report).toContain('Target Threshold: 80%');

    const overall = calculateOverallStats(
      archived.classSchedules,
      archived.attendanceRecords,
      80,
    );
    expect(overall.percentage).toBe(100);
    expect(calculateCourseStats('Unknown', [], [], 75).percentage).toBeNull();
  });

  test('groupConsecutiveDaysOff merges consecutive dates into ranges and deleteDaysOffBatch removes them', () => {
    ensureActiveSemester();
    addDayOff({ kind: 'date', date: '2026-12-10', label: 'Break' });
    addDayOff({ kind: 'date', date: '2026-12-12', label: 'Break' });
    addDayOff({ kind: 'date', date: '2026-12-11', label: 'Break' });
    const single = addDayOff({ kind: 'date', date: '2026-12-20', label: 'Holiday' });

    const groups = groupConsecutiveDaysOff(single);
    expect(groups).toHaveLength(2);
    expect(groups[0].startDate).toBe('2026-12-10');
    expect(groups[0].endDate).toBe('2026-12-12');
    expect(groups[0].items).toHaveLength(3);
    expect(groups[1].startDate).toBe('2026-12-20');
    expect(groups[1].endDate).toBe('2026-12-20');

    const remaining = deleteDaysOffBatch(groups[0].items.map(item => item.id));
    expect(remaining).toHaveLength(1);
    expect(remaining[0].date).toBe('2026-12-20');
  });
});
