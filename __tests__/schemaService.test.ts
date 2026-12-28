import {
  applySchemaMerge,
  parseRoutineSchema,
  previewSchemaMerge,
  SCHEMA_PROMPT_TEMPLATE,
} from '../src/services/schemaService';
import {
  calculateOverallStats,
} from '../src/services/attendanceService';
import {
  clearAllData,
  getAttendanceRecords,
  getDailyOverrides,
  getWeeklySchedule,
  saveAttendanceRecords,
  saveWeeklySchedule,
} from '../src/services/storage';

describe('schemaService', () => {
  beforeEach(() => {
    clearAllData();
  });

  test('prompt includes schema, duration rule, default reminders, and ending prompt', () => {
    expect(SCHEMA_PROMPT_TEMPLATE).toContain('"classes"');
    expect(SCHEMA_PROMPT_TEMPLATE).toContain('durationMinutes');
    expect(SCHEMA_PROMPT_TEMPLATE).toContain('reminderMinutesBefore: 5');
    expect(SCHEMA_PROMPT_TEMPLATE).toContain('checkInReminderEnabled: true');
    expect(SCHEMA_PROMPT_TEMPLATE).toContain('Fill the schema using these classes');
  });

  test('extracts JSON wrapped in AI prose and markdown code fences', () => {
    const pasted = `Sure! Here is your weekly routine extracted from the image:

\`\`\`json
{
  "classes": [
    {
      "courseName": "CSE 101",
      "teacherName": "Dr. Rahman",
      "dayOfWeek": 1,
      "time": "09:00",
      "durationMinutes": 90,
      "totalClasses": 0
    }
  ]
}
\`\`\`

Let me know if you want to adjust reminders {e.g. 10 min before}!`;

    const result = parseRoutineSchema(pasted);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.classes).toHaveLength(1);
    expect(result.classes[0]).toEqual({
      courseName: 'CSE 101',
      teacherName: 'Dr. Rahman',
      dayOfWeek: 1,
      time: '09:00',
      durationMinutes: 90,
      totalClasses: 0,
      reminderMinutesBefore: 5,
      checkInReminderEnabled: true,
    });
  });

  test('extracts raw JSON surrounded by extra text without fences and handles trailing commas', () => {
    const pasted = `Here you go: {"classes": [{"courseName": "MAT 201", "dayOfWeek": "Wednesday", "time": "2:30 PM", "endTime": "4:00 PM",}]} Hope that helps {good luck}!`;
    const result = parseRoutineSchema(pasted);
    expect(result.ok).toBe(true);
    expect(result.classes[0].dayOfWeek).toBe(3);
    expect(result.classes[0].time).toBe('14:30');
    expect(result.classes[0].durationMinutes).toBe(90);
    expect(result.classes[0].reminderMinutesBefore).toBe(5);
    expect(result.classes[0].checkInReminderEnabled).toBe(true);
  });

  test('supports explicit reminder off (null) and checkIn false', () => {
    const pasted = JSON.stringify({
      classes: [
        {
          courseName: 'PHY 102',
          dayOfWeek: 2,
          time: '11:00',
          durationMinutes: 60,
          reminderMinutesBefore: null,
          checkInReminderEnabled: false,
        },
      ],
    });
    const result = parseRoutineSchema(pasted);
    expect(result.ok).toBe(true);
    expect(result.classes[0].reminderMinutesBefore).toBeNull();
    expect(result.classes[0].checkInReminderEnabled).toBe(false);
  });

  test('merge preserves course ID and progress when day/time/duration change', () => {
    saveWeeklySchedule([
      {
        id: 'cls_math_1',
        courseName: 'MAT 201',
        teacherName: 'Prof. A',
        dayOfWeek: 1,
        time: '09:00',
        durationMinutes: 60,
        totalClasses: 0,
        reminderMinutesBefore: 5,
        checkInReminderEnabled: true,
      },
      {
        id: 'cls_math_2',
        courseName: 'MAT 201',
        teacherName: 'Prof. A',
        dayOfWeek: 3,
        time: '09:00',
        durationMinutes: 60,
        totalClasses: 0,
        reminderMinutesBefore: 5,
        checkInReminderEnabled: true,
      },
      {
        id: 'cls_old',
        courseName: 'HIS 105',
        teacherName: 'Prof. Old',
        dayOfWeek: 4,
        time: '15:00',
        durationMinutes: 60,
        totalClasses: 0,
        reminderMinutesBefore: null,
        checkInReminderEnabled: false,
      },
    ]);
    saveAttendanceRecords([
      { id: 'att_1', classId: 'cls_math_1', date: '2026-10-05', status: 'attended' },
      { id: 'att_2', classId: 'cls_math_2', date: '2026-10-07', status: 'missed' },
      { id: 'att_3', classId: 'cls_old', date: '2026-10-08', status: 'attended' },
    ]);

    const parsed = parseRoutineSchema(
      JSON.stringify({
        classes: [
          {
            courseName: 'MAT 201',
            teacherName: 'Prof. B',
            dayOfWeek: 2,
            time: '11:30',
            durationMinutes: 90,
          },
          {
            courseName: 'CSE 220',
            teacherName: 'Dr. C',
            dayOfWeek: 5,
            time: '10:00',
            durationMinutes: 60,
          },
        ],
      }),
    );
    expect(parsed.ok).toBe(true);

    const preview = previewSchemaMerge(parsed.classes);
    expect(preview.updated).toHaveLength(1);
    expect(preview.added).toHaveLength(1);
    expect(preview.removedCourses).toHaveLength(1);
    expect(preview.removedCourses[0].courseName).toBe('HIS 105');
    expect(preview.remappedRecordsCount).toBe(1);
    expect(preview.preservedRecordsCount).toBe(1);

    applySchemaMerge(preview);

    const nextSchedules = getWeeklySchedule();
    expect(nextSchedules).toHaveLength(2);
    expect(nextSchedules.find(c => c.courseName === 'MAT 201')?.id).toBe('cls_math_1');
    expect(nextSchedules.find(c => c.courseName === 'MAT 201')?.time).toBe('11:30');
    expect(nextSchedules.find(c => c.courseName === 'HIS 105')).toBeUndefined();

    const stats = calculateOverallStats(
      getWeeklySchedule(),
      getAttendanceRecords(),
      75,
      getDailyOverrides(),
    );
    expect(stats.attendedCount).toBe(2);
    expect(stats.missedCount).toBe(1);
    const matStats = stats.byCourse.find(c => c.courseName === 'MAT 201');
    expect(matStats?.attendedCount).toBe(1);
    expect(matStats?.missedCount).toBe(1);
    const hisStats = stats.byCourse.find(c => c.courseName === 'HIS 105');
    expect(hisStats?.attendedCount).toBe(1);
  });
});
