import {
  AttendanceRecord,
  AttendanceStatus,
  ClassSchedule,
  DayOff,
  DailyOverride,
  SemesterData,
  getAttendanceRecords,
  getDailyOverrides,
  getDaysOff,
  getSemesterData,
  getSettings,
  getWeeklySchedule,
  saveAttendanceRecords,
  saveDailyOverrides,
  saveDaysOff,
  saveSemesterData,
  saveSettings,
  saveWeeklySchedule,
} from './storage';

export const DAYS_OF_WEEK = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const SHORT_DAYS_OF_WEEK = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
] as const;

export type AttendanceHealth =
  | 'below-threshold'
  | 'warning'
  | 'ok'
  | 'unmarked';

export interface CourseStats {
  courseName: string;
  attendedCount: number;
  missedCount: number;
  markedCount: number;
  plannedTotal: number;
  percentage: number | null;
  status: AttendanceHealth;
}

export interface DailyClassItem {
  id: string;
  courseName: string;
  teacherName: string;
  time: string;
  dayOfWeek: number;
  date: string;
  attendanceStatus: AttendanceStatus | null;
  isOverride: boolean;
  isExtraClass: boolean;
  isCancelled: boolean;
  isDayOff: boolean;
  durationMinutes: number;
  stats: CourseStats;
}

export interface MissedClassEntry {
  id: string;
  classId: string;
  courseName: string;
  teacherName: string;
  date: string;
  time: string;
  durationMinutes: number;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateISO(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) {
    return new Date();
  }
  return new Date(y, m - 1, d);
}

export function shiftDateISO(dateStr: string, deltaDays: number): string {
  const date = parseDateISO(dateStr);
  date.setDate(date.getDate() + deltaDays);
  return formatDateISO(date);
}

export function formatDisplayDate(dateStr: string): string {
  const date = parseDateISO(dateStr);
  const todayStr = formatDateISO(new Date());
  if (dateStr === todayStr) {
    return `Today, ${DAYS_OF_WEEK[date.getDay()].slice(0, 3)} ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  }
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTimeDisplay(time24: string): string {
  const parts = time24.split(':');
  if (parts.length !== 2) {
    return time24;
  }
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return time24;
  }
  const period = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function formatTimeRange(time24: string, durationMinutes: number): string {
  const [hours, minutes] = time24.split(':').map(Number);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59 ||
    !Number.isFinite(durationMinutes) ||
    durationMinutes <= 0
  ) {
    return formatTimeDisplay(time24);
  }
  const start = new Date(2000, 0, 1, hours, minutes);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const timeOptions: Intl.DateTimeFormatOptions = {
    hour: 'numeric',
    minute: '2-digit',
  };
  return `${start.toLocaleTimeString(undefined, timeOptions)}–${end.toLocaleTimeString(undefined, timeOptions)}`;
}

export function calculateAttendanceStatus(
  percentage: number | null,
  threshold: number,
): AttendanceHealth {
  if (percentage === null) {
    return 'unmarked';
  }
  if (percentage < threshold) {
    return 'below-threshold';
  }
  if (percentage < threshold + 5) {
    return 'warning';
  }
  return 'ok';
}

export function calculateClassesToTarget(
  attendedCount: number,
  missedCount: number,
  threshold: number,
): number | null {
  const markedCount = attendedCount + missedCount;
  if (markedCount === 0 || attendedCount / markedCount >= threshold / 100) {
    return 0;
  }
  if (threshold >= 100) {
    return null;
  }
  return Math.ceil(
    (threshold * markedCount - 100 * attendedCount) / (100 - threshold),
  );
}

function normalizeCourse(name: string): string {
  return name.trim().toLowerCase();
}

export function calculateCourseStats(
  courseName: string,
  schedules: ClassSchedule[],
  records: AttendanceRecord[],
  threshold: number,
  overrides: DailyOverride[] = [],
  fallbackClassId?: string,
): CourseStats {
  const normalized = normalizeCourse(courseName);
  const matchingSchedules = schedules.filter(
    s => normalizeCourse(s.courseName) === normalized,
  );
  const matchingIds = new Set(matchingSchedules.map(s => s.id));

  overrides.forEach(o => {
    if (o.courseName && normalizeCourse(o.courseName) === normalized) {
      matchingIds.add(o.classId);
    }
  });

  if (matchingIds.size === 0 && fallbackClassId) {
    matchingIds.add(fallbackClassId);
  }

  const courseRecords = records.filter(r => matchingIds.has(r.classId));
  const attendedCount = courseRecords.filter(
    r => r.status === 'attended',
  ).length;
  const missedCount = courseRecords.filter(r => r.status === 'missed').length;
  const markedCount = attendedCount + missedCount;
  const plannedTotal = matchingSchedules.reduce(
    (sum, s) => sum + (s.totalClasses || 0),
    0,
  );
  const percentage =
    markedCount === 0 ? null : Math.round((attendedCount / markedCount) * 100);

  return {
    courseName,
    attendedCount,
    missedCount,
    markedCount,
    plannedTotal,
    percentage,
    status: calculateAttendanceStatus(percentage, threshold),
  };
}

export function calculateOverallStats(
  schedules: ClassSchedule[],
  records: AttendanceRecord[],
  threshold: number,
  overrides: DailyOverride[] = [],
): {
  attendedCount: number;
  missedCount: number;
  markedCount: number;
  percentage: number | null;
  status: AttendanceHealth;
  byCourse: CourseStats[];
} {
  const attendedCount = records.filter(r => r.status === 'attended').length;
  const missedCount = records.filter(r => r.status === 'missed').length;
  const markedCount = attendedCount + missedCount;
  const percentage =
    markedCount === 0 ? null : Math.round((attendedCount / markedCount) * 100);

  const uniqueCourseNames: string[] = [];
  const seen = new Set<string>();
  schedules.forEach(s => {
    const key = normalizeCourse(s.courseName);
    if (!seen.has(key)) {
      seen.add(key);
      uniqueCourseNames.push(s.courseName.trim());
    }
  });
  overrides.forEach(override => {
    if (!override.courseName) {
      return;
    }
    const key = normalizeCourse(override.courseName);
    if (!seen.has(key)) {
      seen.add(key);
      uniqueCourseNames.push(override.courseName.trim());
    }
  });

  const byCourse = uniqueCourseNames.map(name =>
    calculateCourseStats(name, schedules, records, threshold, overrides),
  );

  return {
    attendedCount,
    missedCount,
    markedCount,
    percentage,
    status: calculateAttendanceStatus(percentage, threshold),
    byCourse,
  };
}

function findDayOffForDate(dateStr: string): DayOff | undefined {
  const dayOfWeek = parseDateISO(dateStr).getDay();
  return getDaysOff().find(
    dayOff =>
      (dayOff.kind === 'date' && dayOff.date === dateStr) ||
      (dayOff.kind === 'weekday' &&
        dayOff.dayOfWeek === dayOfWeek &&
        (!dayOff.startsOn || dateStr >= dayOff.startsOn)),
  );
}

export function getTodaySchedule(
  dateStr: string,
  schedules: ClassSchedule[],
  overrides: DailyOverride[],
  records: AttendanceRecord[],
  threshold: number,
): DailyClassItem[] {
  const dayOfWeek = parseDateISO(dateStr).getDay();
  const dateOverrides = overrides.filter(o => o.date === dateStr);
  const dayOff = findDayOffForDate(dateStr);
  const recordByClassId = new Map<string, AttendanceRecord>();
  records
    .filter(r => r.date === dateStr)
    .forEach(r => recordByClassId.set(r.classId, r));

  const items: DailyClassItem[] = schedules
    .filter(cls => cls.dayOfWeek === dayOfWeek)
    .map(cls => {
      const override = dateOverrides.find(o => o.classId === cls.id);
      const courseName = override?.courseName || cls.courseName;
      const teacherName = override?.teacherName || cls.teacherName;
      const time = override?.time || cls.time;
      const isDayOff = Boolean(dayOff);
      const isCancelled = isDayOff || override?.status === 'cancelled';
      const record = recordByClassId.get(cls.id);

      return {
        id: cls.id,
        courseName,
        teacherName,
        time,
        dayOfWeek,
        date: dateStr,
        attendanceStatus: isCancelled ? null : (record?.status ?? null),
        isOverride: Boolean(override),
        isExtraClass: false,
        isCancelled,
        isDayOff,
        durationMinutes:
          cls.durationMinutes ?? getSettings().classDurationMinutes ?? 60,
        stats: calculateCourseStats(
          courseName,
          schedules,
          records,
          threshold,
          overrides,
          cls.id,
        ),
      };
    });

  // Add one-off extra classes from dailyOverrides not present in weekly schedule for this day
  dateOverrides.forEach(override => {
    const alreadyPresent = items.some(item => item.id === override.classId);
    if (!alreadyPresent) {
      const fallbackSchedule = schedules.find(s => s.id === override.classId);
      const courseName =
        override.courseName || fallbackSchedule?.courseName || 'Extra Class';
      const teacherName =
        override.teacherName || fallbackSchedule?.teacherName || '';
      const time = override.time || fallbackSchedule?.time || '09:00';
      const isDayOff = Boolean(dayOff);
      const isCancelled = isDayOff || override.status === 'cancelled';
      const record = recordByClassId.get(override.classId);

      items.push({
        id: override.classId,
        courseName,
        teacherName,
        time,
        dayOfWeek,
        date: dateStr,
        attendanceStatus: isCancelled ? null : (record?.status ?? null),
        isOverride: true,
        isExtraClass: true,
        isCancelled,
        isDayOff,
        durationMinutes:
          override.durationMinutes ??
          fallbackSchedule?.durationMinutes ??
          getSettings().classDurationMinutes ??
          60,
        stats: calculateCourseStats(
          courseName,
          schedules,
          records,
          threshold,
          overrides,
          override.classId,
        ),
      });
    }
  });

  return items.sort((a, b) => a.time.localeCompare(b.time));
}

export function syncActiveSemesterSnapshot(): SemesterData {
  const semester = ensureActiveSemester();
  const updated: SemesterData = {
    ...semester,
    classSchedules: getWeeklySchedule(),
    attendanceRecords: getAttendanceRecords(),
    dailyOverrides: getDailyOverrides(),
    daysOff: getDaysOff(),
  };
  saveSemesterData(updated);
  return updated;
}

export function ensureActiveSemester(): SemesterData {
  const settings = getSettings();
  if (settings.currentSemesterId) {
    const existing = getSemesterData(settings.currentSemesterId);
    if (existing) {
      return existing;
    }
  }

  const today = new Date();
  const endDate = new Date(today);
  endDate.setMonth(endDate.getMonth() + 4);

  const newSemester: SemesterData = {
    id: generateId('sem'),
    name: `Semester ${today.getFullYear()}`,
    startDate: formatDateISO(today),
    endDate: formatDateISO(endDate),
    classSchedules: getWeeklySchedule(),
    attendanceRecords: getAttendanceRecords(),
    dailyOverrides: getDailyOverrides(),
    daysOff: getDaysOff(),
  };

  saveSemesterData(newSemester);
  saveSettings({
    ...settings,
    currentSemesterId: newSemester.id,
  });

  return newSemester;
}

export function updateActiveSemesterMeta(
  name: string,
  startDate: string,
  endDate: string,
): SemesterData {
  const active = ensureActiveSemester();
  const updated: SemesterData = {
    ...active,
    name: name.trim() || active.name,
    startDate,
    endDate,
    classSchedules: getWeeklySchedule(),
    attendanceRecords: getAttendanceRecords(),
    dailyOverrides: getDailyOverrides(),
    daysOff: getDaysOff(),
  };
  saveSemesterData(updated);
  return updated;
}

export function markAttendance(
  classId: string,
  dateStr: string,
  status: AttendanceStatus | null,
): AttendanceRecord[] {
  if (status !== null && findDayOffForDate(dateStr)) {
    throw new Error('Attendance cannot be marked on a scheduled day off.');
  }
  const records = getAttendanceRecords();
  const filtered = records.filter(
    r => !(r.classId === classId && r.date === dateStr),
  );

  const nextRecords =
    status === null
      ? filtered
      : [
          ...filtered,
          {
            id: generateId('att'),
            classId,
            date: dateStr,
            status,
          },
        ];

  saveAttendanceRecords(nextRecords);
  syncActiveSemesterSnapshot();
  return nextRecords;
}

export function addClassSchedule(
  input: Omit<ClassSchedule, 'id'>,
): ClassSchedule[] {
  const defaultDuration = getSettings().classDurationMinutes ?? 60;
  const durationMinutes =
    input.durationMinutes === undefined
      ? defaultDuration
      : input.durationMinutes;
  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 15 ||
    durationMinutes > 240
  ) {
    throw new Error('Class duration must be between 15 and 240 minutes.');
  }
  if (
    input.reminderMinutesBefore != null &&
    (!Number.isInteger(input.reminderMinutesBefore) ||
      input.reminderMinutesBefore < 1 ||
      input.reminderMinutesBefore > 180)
  ) {
    throw new Error('Reminder lead time must be between 1 and 180 minutes.');
  }
  const current = getWeeklySchedule();
  const next: ClassSchedule[] = [
    ...current,
    {
      ...input,
      id: generateId('cls'),
      courseName: input.courseName.trim(),
      teacherName: input.teacherName.trim(),
      durationMinutes,
      reminderMinutesBefore: input.reminderMinutesBefore ?? null,
      checkInReminderEnabled: input.checkInReminderEnabled ?? false,
    },
  ];
  saveWeeklySchedule(next);
  syncActiveSemesterSnapshot();
  return next;
}

export function updateClassSchedule(updated: ClassSchedule): ClassSchedule[] {
  const durationMinutes =
    updated.durationMinutes ?? getSettings().classDurationMinutes ?? 60;
  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 15 ||
    durationMinutes > 240
  ) {
    throw new Error('Class duration must be between 15 and 240 minutes.');
  }
  if (
    updated.reminderMinutesBefore != null &&
    (!Number.isInteger(updated.reminderMinutesBefore) ||
      updated.reminderMinutesBefore < 1 ||
      updated.reminderMinutesBefore > 180)
  ) {
    throw new Error('Reminder lead time must be between 1 and 180 minutes.');
  }
  const current = getWeeklySchedule();
  const next = current.map(cls =>
    cls.id === updated.id
      ? {
          ...updated,
          courseName: updated.courseName.trim(),
          teacherName: updated.teacherName.trim(),
          durationMinutes,
          reminderMinutesBefore: updated.reminderMinutesBefore ?? null,
          checkInReminderEnabled: updated.checkInReminderEnabled ?? false,
        }
      : cls,
  );
  saveWeeklySchedule(next);
  syncActiveSemesterSnapshot();
  return next;
}

export function deleteClassSchedule(classId: string): ClassSchedule[] {
  const nextSchedules = getWeeklySchedule().filter(cls => cls.id !== classId);
  saveWeeklySchedule(nextSchedules);

  const nextRecords = getAttendanceRecords().filter(r => r.classId !== classId);
  saveAttendanceRecords(nextRecords);

  const nextOverrides = getDailyOverrides().filter(o => o.classId !== classId);
  saveDailyOverrides(nextOverrides);

  syncActiveSemesterSnapshot();
  return nextSchedules;
}

export function addExtraClassForDate(
  dateStr: string,
  courseName: string,
  teacherName: string,
  time: string,
  durationMinutes = getSettings().classDurationMinutes ?? 60,
): DailyOverride[] {
  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 15 ||
    durationMinutes > 240
  ) {
    throw new Error('Class duration must be between 15 and 240 minutes.');
  }
  const current = getDailyOverrides();
  const override: DailyOverride = {
    id: generateId('ovr'),
    date: dateStr,
    classId: generateId('extra'),
    status: 'scheduled',
    courseName: courseName.trim(),
    teacherName: teacherName.trim(),
    time,
    durationMinutes,
  };
  const next = [...current, override];
  saveDailyOverrides(next);
  syncActiveSemesterSnapshot();
  return next;
}

export function toggleCancelClassForDate(
  dateStr: string,
  classId: string,
): DailyOverride[] {
  const current = getDailyOverrides();
  const existing = current.find(
    o => o.date === dateStr && o.classId === classId,
  );

  let next: DailyOverride[];
  if (existing && existing.status === 'cancelled') {
    next = current.filter(o => o.id !== existing.id);
  } else if (existing) {
    next = current.map(o =>
      o.id === existing.id ? { ...o, status: 'cancelled' } : o,
    );
  } else {
    next = [
      ...current,
      {
        id: generateId('ovr'),
        date: dateStr,
        classId,
        status: 'cancelled',
      },
    ];
  }

  saveDailyOverrides(next);
  // If cancelled, clear any attendance mark for that date
  const isNowCancelled = next.some(
    o => o.date === dateStr && o.classId === classId && o.status === 'cancelled',
  );
  if (isNowCancelled) {
    const records = getAttendanceRecords().filter(
      r => !(r.classId === classId && r.date === dateStr),
    );
    saveAttendanceRecords(records);
  }
  syncActiveSemesterSnapshot();
  return next;
}

export function closeAndStartNewSemester(nextName?: string): {
  archived: SemesterData;
  next: SemesterData;
} {
  const archived = syncActiveSemesterSnapshot();

  // Clear active working lists while keeping archived semester_<id> stored
  saveWeeklySchedule([]);
  saveAttendanceRecords([]);
  saveDailyOverrides([]);
  saveDaysOff([]);

  const today = new Date();
  const endDate = new Date(today);
  endDate.setMonth(endDate.getMonth() + 4);

  const next: SemesterData = {
    id: generateId('sem'),
    name: nextName?.trim() || `Semester ${today.getFullYear()} (New)`,
    startDate: formatDateISO(today),
    endDate: formatDateISO(endDate),
    classSchedules: [],
    attendanceRecords: [],
    dailyOverrides: [],
    daysOff: [],
  };

  saveSemesterData(next);
  const settings = getSettings();
  saveSettings({
    ...settings,
    currentSemesterId: next.id,
  });

  return { archived, next };
}

export function addDayOff(
  input: Omit<DayOff, 'id'>,
): DayOff[] {
  if (
    input.kind === 'date' &&
    (!input.date ||
      !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
      formatDateISO(parseDateISO(input.date)) !== input.date)
  ) {
    throw new Error('A valid date is required for a one-off day off.');
  }
  if (
    input.kind === 'weekday' &&
    (input.dayOfWeek === undefined ||
      !Number.isInteger(input.dayOfWeek) ||
      input.dayOfWeek < 0 ||
      input.dayOfWeek > 6)
  ) {
    throw new Error('A valid weekday is required for a recurring day off.');
  }
  const current = getDaysOff();
  const duplicate = current.some(
    dayOff =>
      dayOff.kind === input.kind &&
      (input.kind === 'date'
        ? dayOff.date === input.date
        : dayOff.dayOfWeek === input.dayOfWeek &&
          dayOff.startsOn === input.startsOn),
  );
  if (duplicate) {
    return current;
  }
  const next = [...current, { ...input, id: generateId('off') }];
  saveDaysOff(next);

  const records = getAttendanceRecords();
  const remainingRecords = records.filter(record => {
    if (input.kind === 'date') {
      return record.date !== input.date;
    }
    return (
      parseDateISO(record.date).getDay() !== input.dayOfWeek ||
      Boolean(input.startsOn && record.date < input.startsOn)
    );
  });
  if (remainingRecords.length !== records.length) {
    saveAttendanceRecords(remainingRecords);
  }
  syncActiveSemesterSnapshot();
  return next;
}

export function deleteDayOff(dayOffId: string): DayOff[] {
  const next = getDaysOff().filter(dayOff => dayOff.id !== dayOffId);
  saveDaysOff(next);
  syncActiveSemesterSnapshot();
  return next;
}

export function deleteDaysOffBatch(dayOffIds: string[]): DayOff[] {
  const idSet = new Set(dayOffIds);
  const next = getDaysOff().filter(dayOff => !idSet.has(dayOff.id));
  saveDaysOff(next);
  syncActiveSemesterSnapshot();
  return next;
}

export interface DayOffDisplayGroup {
  key: string;
  kind: 'date-range' | 'weekday';
  startDate?: string;
  endDate?: string;
  dayOfWeek?: number;
  label?: string;
  items: DayOff[];
}

export function groupConsecutiveDaysOff(
  daysOff: DayOff[],
): DayOffDisplayGroup[] {
  const dateItems = daysOff
    .filter(
      (item): item is DayOff & { date: string } =>
        item.kind === 'date' && typeof item.date === 'string',
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const groups: DayOffDisplayGroup[] = [];
  for (const item of dateItems) {
    const last = groups[groups.length - 1];
    if (
      last &&
      last.kind === 'date-range' &&
      last.endDate &&
      shiftDateISO(last.endDate, 1) === item.date
    ) {
      last.endDate = item.date;
      last.items.push(item);
      last.key = `${last.startDate}_${last.endDate}`;
      if (!last.label && item.label) {
        last.label = item.label;
      }
    } else {
      groups.push({
        key: item.date,
        kind: 'date-range',
        startDate: item.date,
        endDate: item.date,
        label: item.label,
        items: [item],
      });
    }
  }

  const weekdayItems = daysOff.filter(item => item.kind === 'weekday');
  for (const item of weekdayItems) {
    groups.push({
      key: item.id,
      kind: 'weekday',
      dayOfWeek: item.dayOfWeek,
      label: item.label,
      items: [item],
    });
  }

  return groups;
}

export function getMissedClasses(
  schedules: ClassSchedule[],
  records: AttendanceRecord[],
  overrides: DailyOverride[] = getDailyOverrides(),
): MissedClassEntry[] {
  const scheduleById = new Map(schedules.map(schedule => [schedule.id, schedule]));
  return records
    .filter(record => record.status === 'missed')
    .flatMap(record => {
      const schedule = scheduleById.get(record.classId);
      const override = overrides.find(
        item =>
          item.classId === record.classId &&
          item.date === record.date &&
          item.status !== 'cancelled',
      );
      if (!schedule && !override) {
        return [];
      }
      return [{
        id: record.id,
        classId: record.classId,
        courseName: override?.courseName || schedule?.courseName || 'Class',
        teacherName: override?.teacherName || schedule?.teacherName || '',
        date: record.date,
        time: override?.time || schedule?.time || '09:00',
        durationMinutes:
          override?.durationMinutes ??
          schedule?.durationMinutes ??
          getSettings().classDurationMinutes ??
          60,
      }];
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
}

export function buildSemesterExportReport(
  semester: SemesterData,
  threshold: number,
): string {
  const overall = calculateOverallStats(
    semester.classSchedules,
    semester.attendanceRecords,
    threshold,
    semester.dailyOverrides,
  );

  const pct = overall.percentage !== null ? `${overall.percentage}%` : 'N/A';
  const status = overall.percentage === null
    ? 'No data'
    : overall.percentage >= threshold
    ? '✅ Above target'
    : '⚠️ Below target';

  const now = new Date().toLocaleDateString(undefined, {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  const lines: string[] = [
    `# ${semester.name} — Attendance Report`,
    '',
    `> Generated on ${now}`,
    '',
    '---',
    '',
    '## Overview',
    '',
    `| | |`,
    `|---|---|`,
    `| **Period** | ${semester.startDate} → ${semester.endDate} |`,
    `| **Target** | ${threshold}% |`,
    `| **Overall attendance** | ${pct} |`,
    `| **Classes attended** | ${overall.attendedCount} of ${overall.markedCount} |`,
    `| **Classes missed** | ${overall.missedCount} |`,
    `| **Status** | ${status} |`,
    '',
    '---',
    '',
    '## Course Breakdown',
    '',
  ];

  if (overall.byCourse.length === 0) {
    lines.push('*No courses scheduled.*');
  } else {
    lines.push('| Course | Attended | Missed | Total | % | Status |');
    lines.push('|--------|----------|--------|-------|---|--------|');
    overall.byCourse.forEach(course => {
      const coursePct = course.percentage !== null ? `${course.percentage}%` : 'N/A';
      const courseStatus = course.percentage === null
        ? '—'
        : course.percentage >= threshold
        ? '✅ On track'
        : course.percentage >= threshold - 5
        ? '⚠️ Near target'
        : '❌ At risk';
      lines.push(
        `| ${course.courseName} | ${course.attendedCount} | ${course.missedCount} | ${course.markedCount} | **${coursePct}** | ${courseStatus} |`,
      );
    });
  }

  // Missed class log
  const missedRecords = semester.attendanceRecords.filter(r => r.status === 'missed');
  if (missedRecords.length > 0) {
    lines.push('', '---', '', '## Missed Classes', '');
    // group by course
    const byCourse: Record<string, string[]> = {};
    missedRecords.forEach(r => {
      const course = semester.classSchedules.find(s => s.id === r.classId);
      const name = course?.courseName ?? 'Unknown';
      if (!byCourse[name]) byCourse[name] = [];
      byCourse[name].push(r.date);
    });
    Object.entries(byCourse).forEach(([name, dates]) => {
      lines.push(`### ${name}`);
      dates.sort().forEach(date => {
        const d = new Date(`${date}T12:00:00`);
        lines.push(`- ${d.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}`);
      });
      lines.push('');
    });
  }

  lines.push('---', '', `*Report generated by Attendance Tracker — ${semester.name}*`);

  return lines.join('\n');
}
