import {
  AttendanceRecord,
  ClassSchedule,
  DailyOverride,
  getAttendanceRecords,
  getDailyOverrides,
  getSettings,
  getWeeklySchedule,
  saveAttendanceRecords,
  saveDailyOverrides,
  saveWeeklySchedule,
} from './storage';
import {
  DAYS_OF_WEEK,
  generateId,
  syncActiveSemesterSnapshot,
} from './attendanceService';

export const DEFAULT_REMINDER_MINUTES_BEFORE = 5;
export const DEFAULT_CHECK_IN_REMINDER_ENABLED = true;

export const SCHEMA_PROMPT_TEMPLATE = `You are helping me import my weekly class routine into an Attendance Tracker app.

Use the routine image (PNG) I attach and the list of classes I provide at the bottom to extract ONLY my classes and return a JSON object matching the exact schema below.

JSON Schema:
{
  "classes": [
    {
      "courseName": "string (exact, consistent course name or code)",
      "teacherName": "string (teacher name, or \"\" if not shown)",
      "dayOfWeek": 0,
      "time": "HH:mm (24-hour start time, e.g. \"09:00\" or \"14:30\")",
      "durationMinutes": 60,
      "totalClasses": 0,
      "reminderMinutesBefore": 5,
      "checkInReminderEnabled": true
    }
  ]
}

Rules:
1. dayOfWeek mapping: 0 = Sunday, 1 = Monday, 2 = Tuesday, 3 = Wednesday, 4 = Thursday, 5 = Friday, 6 = Saturday.
2. time MUST be in 24-hour "HH:mm" format (e.g. 9:00 AM -> "09:00", 2:30 PM -> "14:30").
3. Calculate durationMinutes directly from the start and end time shown in the routine image (integer between 15 and 240). For example, 09:00–10:30 = 90.
4. If a class meets multiple times a week, create one separate entry in "classes" for each day/time slot.
5. Keep courseName identical across all slots of the same course (attendance progress is tracked by courseName).
6. Use "" for teacherName if not shown, and 0 for totalClasses if unspecified.
7. Reminders:
   - reminderMinutesBefore: minutes before class to notify (integer 1–180, or null to turn off). Default is 5.
   - checkInReminderEnabled: boolean for the after-class attendance check-in reminder. Default is true.
   - If I do not specify reminder preferences below, use reminderMinutesBefore: 5 and checkInReminderEnabled: true.
8. Return ONLY the JSON inside a single \`\`\`json code block, with no extra commentary. If any class, day, or duration is unreadable, ask me briefly instead of guessing.

Fill the schema using these classes (and let me know your reminder preference if you want something other than 5 min before + after-class check-in ON):
`;

export interface ParsedSchemaClass {
  courseName: string;
  teacherName: string;
  dayOfWeek: number;
  time: string;
  durationMinutes: number;
  totalClasses: number;
  reminderMinutesBefore: number | null;
  checkInReminderEnabled: boolean;
}

export interface ParseSchemaResult {
  ok: boolean;
  classes: ParsedSchemaClass[];
  errors: string[];
  warnings: string[];
}

export interface SchemaMergePreview {
  added: ParsedSchemaClass[];
  updated: Array<{
    existing: ClassSchedule;
    next: ParsedSchemaClass;
  }>;
  unchanged: Array<{
    existing: ClassSchedule;
    next: ParsedSchemaClass;
  }>;
  removedCourses: Array<{
    courseName: string;
    slotCount: number;
    preservedRecordsCount: number;
  }>;
  removedSlotsCount: number;
  remappedRecordsCount: number;
  preservedRecordsCount: number;
  nextSchedules: ClassSchedule[];
  nextRecords: AttendanceRecord[];
  nextOverrides: DailyOverride[];
}

function normalizeCourse(name: string): string {
  return name.trim().toLowerCase();
}

const DAY_NAME_MAP: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

function parseDayOfWeek(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    if (/^[0-6]$/.test(trimmed)) {
      return Number(trimmed);
    }
    if (trimmed in DAY_NAME_MAP) {
      return DAY_NAME_MAP[trimmed];
    }
  }
  return null;
}

function parseTimeTo24(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  const match24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (match24) {
    const h = Number(match24[1]);
    const m = Number(match24[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
    return null;
  }
  const match12 = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(trimmed);
  if (match12) {
    let h = Number(match12[1]);
    const m = Number(match12[2]);
    const period = match12[3].toLowerCase();
    if (h < 1 || h > 12 || m < 0 || m > 59) {
      return null;
    }
    if (period === 'pm' && h !== 12) {
      h += 12;
    } else if (period === 'am' && h === 12) {
      h = 0;
    }
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  return null;
}

function timeToMinutes(time24: string): number {
  const [h, m] = time24.split(':').map(Number);
  return h * 60 + m;
}

function extractBalancedJson(input: string, openChar: '{' | '[', startIdx: number): string | null {
  const closeChar = openChar === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startIdx; i < input.length; i++) {
    const ch = input[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === openChar) {
      depth++;
    } else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        return input.slice(startIdx, i + 1);
      }
    }
  }
  return null;
}

function tryParseJsonString(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    const cleaned = raw
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/,\s*([}\]])/g, '$1');
    return JSON.parse(cleaned);
  }
}

export function extractJsonFromText(rawInput: string): unknown {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Paste the JSON schema returned by your AI first.');
  }

  // 1. Prefer fenced code blocks (handles extra text before/after AI responses).
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(trimmed)) !== null) {
    const candidate = match[1].trim();
    if (!candidate) {
      continue;
    }
    try {
      return tryParseJsonString(candidate);
    } catch {
      // Try next code block or balanced scan below
    }
  }

  // 2. Try parsing the whole input directly.
  try {
    return tryParseJsonString(trimmed);
  } catch {
    // Fallback to scanning for balanced JSON object or array
  }

  // 3. Scan for the first valid balanced `{ ... }` or `[ ... ]`.
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '{' || ch === '[') {
      const candidate = extractBalancedJson(trimmed, ch, i);
      if (candidate) {
        try {
          return tryParseJsonString(candidate);
        } catch {
          // Continue scanning in case an earlier brace was prose
        }
      }
    }
  }

  throw new Error(
    'Could not find valid JSON in the pasted text. Copy the full JSON block from your AI response and try again.',
  );
}

export function parseRoutineSchema(
  rawInput: string,
  defaultDurationMinutes = getSettings().classDurationMinutes ?? 60,
): ParseSchemaResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  let parsed: unknown;
  try {
    parsed = extractJsonFromText(rawInput);
  } catch (error) {
    return {
      ok: false,
      classes: [],
      errors: [error instanceof Error ? error.message : 'Invalid JSON.'],
      warnings: [],
    };
  }

  let rawClasses: unknown;
  if (Array.isArray(parsed)) {
    rawClasses = parsed;
    warnings.push('Imported from a JSON array (wrapped automatically).');
  } else if (
    parsed &&
    typeof parsed === 'object' &&
    Array.isArray((parsed as Record<string, unknown>).classes)
  ) {
    rawClasses = (parsed as Record<string, unknown>).classes;
  } else {
    return {
      ok: false,
      classes: [],
      errors: ['JSON must contain a "classes" array.'],
      warnings,
    };
  }

  if (!Array.isArray(rawClasses) || rawClasses.length === 0) {
    return {
      ok: false,
      classes: [],
      errors: ['No classes found in the schema.'],
      warnings,
    };
  }

  const classes: ParsedSchemaClass[] = [];
  const seenSlots = new Set<string>();

  rawClasses.forEach((entry, index) => {
    const label = `Class #${index + 1}`;
    if (!entry || typeof entry !== 'object') {
      errors.push(`${label} must be an object.`);
      return;
    }
    const obj = entry as Record<string, unknown>;

    const rawCourse =
      typeof obj.courseName === 'string'
        ? obj.courseName.trim()
        : typeof obj.course === 'string'
          ? obj.course.trim()
          : '';
    if (!rawCourse) {
      errors.push(`${label} is missing courseName.`);
      return;
    }

    const teacherName =
      typeof obj.teacherName === 'string'
        ? obj.teacherName.trim()
        : typeof obj.teacher === 'string'
          ? obj.teacher.trim()
          : '';

    const dayOfWeek = parseDayOfWeek(obj.dayOfWeek ?? obj.day);
    if (dayOfWeek === null) {
      errors.push(`${rawCourse} (${label}) has an invalid dayOfWeek.`);
      return;
    }

    const time = parseTimeTo24(obj.time ?? obj.startTime);
    if (!time) {
      errors.push(`${rawCourse} (${label}) has an invalid time (expected HH:mm).`);
      return;
    }

    const slotKey = `${normalizeCourse(rawCourse)}|${dayOfWeek}|${time}`;
    if (seenSlots.has(slotKey)) {
      warnings.push(
        `Skipped duplicate entry for ${rawCourse} (${DAYS_OF_WEEK[dayOfWeek]} ${time}).`,
      );
      return;
    }
    seenSlots.add(slotKey);

    let durationMinutes: number;
    if (typeof obj.durationMinutes === 'number' && Number.isFinite(obj.durationMinutes)) {
      durationMinutes = Math.round(obj.durationMinutes);
    } else if (typeof obj.endTime === 'string') {
      const parsedEnd = parseTimeTo24(obj.endTime);
      if (parsedEnd) {
        const diff = timeToMinutes(parsedEnd) - timeToMinutes(time);
        durationMinutes = diff > 0 ? diff : defaultDurationMinutes;
      } else {
        durationMinutes = defaultDurationMinutes;
        warnings.push(`${rawCourse} used default duration (${defaultDurationMinutes} min).`);
      }
    } else {
      durationMinutes = defaultDurationMinutes;
      warnings.push(`${rawCourse} used default duration (${defaultDurationMinutes} min).`);
    }

    if (durationMinutes < 15 || durationMinutes > 240) {
      const clamped = Math.min(240, Math.max(15, durationMinutes));
      warnings.push(
        `${rawCourse} duration adjusted from ${durationMinutes} to ${clamped} min.`,
      );
      durationMinutes = clamped;
    }

    let totalClasses = 0;
    if (
      typeof obj.totalClasses === 'number' &&
      Number.isFinite(obj.totalClasses) &&
      obj.totalClasses > 0
    ) {
      totalClasses = Math.round(obj.totalClasses);
    }

    let reminderMinutesBefore: number | null;
    if (obj.reminderMinutesBefore === undefined) {
      reminderMinutesBefore = DEFAULT_REMINDER_MINUTES_BEFORE;
    } else if (
      obj.reminderMinutesBefore === null ||
      obj.reminderMinutesBefore === false ||
      obj.reminderMinutesBefore === 0
    ) {
      reminderMinutesBefore = null;
    } else if (
      typeof obj.reminderMinutesBefore === 'number' &&
      Number.isFinite(obj.reminderMinutesBefore)
    ) {
      const rounded = Math.round(obj.reminderMinutesBefore);
      if (rounded < 1 || rounded > 180) {
        const clamped = Math.min(180, Math.max(1, rounded));
        warnings.push(
          `${rawCourse} reminder adjusted from ${rounded} to ${clamped} min.`,
        );
        reminderMinutesBefore = clamped;
      } else {
        reminderMinutesBefore = rounded;
      }
    } else {
      reminderMinutesBefore = DEFAULT_REMINDER_MINUTES_BEFORE;
      warnings.push(
        `${rawCourse} used default reminder (${DEFAULT_REMINDER_MINUTES_BEFORE} min before).`,
      );
    }

    const checkInReminderEnabled =
      typeof obj.checkInReminderEnabled === 'boolean'
        ? obj.checkInReminderEnabled
        : DEFAULT_CHECK_IN_REMINDER_ENABLED;

    classes.push({
      courseName: rawCourse,
      teacherName,
      dayOfWeek,
      time,
      durationMinutes,
      totalClasses,
      reminderMinutesBefore,
      checkInReminderEnabled,
    });
  });

  return {
    ok: errors.length === 0 && classes.length > 0,
    classes,
    errors,
    warnings,
  };
}

function isSameScheduleData(
  existing: ClassSchedule,
  incoming: ParsedSchemaClass,
  defaultDuration: number,
): boolean {
  return (
    existing.courseName.trim() === incoming.courseName.trim() &&
    existing.teacherName.trim() === incoming.teacherName.trim() &&
    existing.dayOfWeek === incoming.dayOfWeek &&
    existing.time === incoming.time &&
    (existing.durationMinutes ?? defaultDuration) === incoming.durationMinutes &&
    (existing.totalClasses || 0) === incoming.totalClasses &&
    (existing.reminderMinutesBefore ?? null) === incoming.reminderMinutesBefore &&
    (existing.checkInReminderEnabled ?? false) === incoming.checkInReminderEnabled
  );
}

export function previewSchemaMerge(
  incomingClasses: ParsedSchemaClass[],
  existingSchedules: ClassSchedule[] = getWeeklySchedule(),
  existingRecords: AttendanceRecord[] = getAttendanceRecords(),
  existingOverrides: DailyOverride[] = getDailyOverrides(),
  defaultDuration: number = getSettings().classDurationMinutes ?? 60,
): SchemaMergePreview {
  const existingByCourse = new Map<string, ClassSchedule[]>();
  existingSchedules.forEach(cls => {
    const key = normalizeCourse(cls.courseName);
    const list = existingByCourse.get(key) ?? [];
    list.push(cls);
    existingByCourse.set(key, list);
  });

  const incomingByCourse = new Map<string, ParsedSchemaClass[]>();
  incomingClasses.forEach(cls => {
    const key = normalizeCourse(cls.courseName);
    const list = incomingByCourse.get(key) ?? [];
    list.push(cls);
    incomingByCourse.set(key, list);
  });

  const added: ParsedSchemaClass[] = [];
  const updated: Array<{ existing: ClassSchedule; next: ParsedSchemaClass }> = [];
  const unchanged: Array<{ existing: ClassSchedule; next: ParsedSchemaClass }> = [];
  const nextSchedules: ClassSchedule[] = [];

  // Track classId remapping for dropped slots of courses that still exist.
  const remapByOldId = new Map<string, string>();
  const removedExistingById = new Map<string, ClassSchedule>();

  incomingByCourse.forEach((courseIncoming, courseKey) => {
    const pool = [...(existingByCourse.get(courseKey) ?? [])];
    const usedIds = new Set<string>();
    const paired: Array<{ existing: ClassSchedule | null; next: ParsedSchemaClass }> =
      courseIncoming.map(next => ({ existing: null, next }));

    // Pass 1: exact (day + time) match
    paired.forEach(item => {
      const idx = pool.findIndex(
        e =>
          !usedIds.has(e.id) &&
          e.dayOfWeek === item.next.dayOfWeek &&
          e.time === item.next.time,
      );
      if (idx !== -1) {
        item.existing = pool[idx];
        usedIds.add(pool[idx].id);
      }
    });

    // Pass 2: same day match
    paired.forEach(item => {
      if (item.existing) {
        return;
      }
      const idx = pool.findIndex(
        e => !usedIds.has(e.id) && e.dayOfWeek === item.next.dayOfWeek,
      );
      if (idx !== -1) {
        item.existing = pool[idx];
        usedIds.add(pool[idx].id);
      }
    });

    // Pass 3: any remaining slot of the same course
    paired.forEach(item => {
      if (item.existing) {
        return;
      }
      const idx = pool.findIndex(e => !usedIds.has(e.id));
      if (idx !== -1) {
        item.existing = pool[idx];
        usedIds.add(pool[idx].id);
      }
    });

    const survivingCourseIds: string[] = [];

    paired.forEach(({ existing, next }) => {
      if (existing) {
        const merged: ClassSchedule = {
          id: existing.id,
          courseName: next.courseName,
          teacherName: next.teacherName,
          dayOfWeek: next.dayOfWeek,
          time: next.time,
          durationMinutes: next.durationMinutes,
          totalClasses: next.totalClasses,
          reminderMinutesBefore: next.reminderMinutesBefore,
          checkInReminderEnabled: next.checkInReminderEnabled,
        };
        nextSchedules.push(merged);
        survivingCourseIds.push(merged.id);

        if (isSameScheduleData(existing, next, defaultDuration)) {
          unchanged.push({ existing, next });
        } else {
          updated.push({ existing, next });
        }
      } else {
        const created: ClassSchedule = {
          id: generateId('cls'),
          courseName: next.courseName,
          teacherName: next.teacherName,
          dayOfWeek: next.dayOfWeek,
          time: next.time,
          durationMinutes: next.durationMinutes,
          totalClasses: next.totalClasses,
          reminderMinutesBefore: next.reminderMinutesBefore,
          checkInReminderEnabled: next.checkInReminderEnabled,
        };
        nextSchedules.push(created);
        survivingCourseIds.push(created.id);
        added.push(next);
      }
    });

    // Any leftover old slots for this still-active course get remapped to the first surviving ID
    const leftover = pool.filter(e => !usedIds.has(e.id));
    if (leftover.length > 0 && survivingCourseIds.length > 0) {
      leftover.forEach(oldSlot => {
        remapByOldId.set(oldSlot.id, survivingCourseIds[0]);
        removedExistingById.set(oldSlot.id, oldSlot);
      });
    }
  });

  // Courses completely removed from the new schema: remove weekly slot, preserve history via DailyOverride
  const removedCoursesMap = new Map<
    string,
    { courseName: string; slotCount: number; preservedRecordsCount: number }
  >();
  const droppedCourseSlotsById = new Map<string, ClassSchedule>();

  existingByCourse.forEach((slots, courseKey) => {
    if (!incomingByCourse.has(courseKey)) {
      removedCoursesMap.set(courseKey, {
        courseName: slots[0].courseName,
        slotCount: slots.length,
        preservedRecordsCount: 0,
      });
      slots.forEach(slot => {
        droppedCourseSlotsById.set(slot.id, slot);
        removedExistingById.set(slot.id, slot);
      });
    }
  });

  // Remap records & preserve removed-course records via DailyOverride snapshots
  const nextOverrides: DailyOverride[] = existingOverrides.map(o => ({ ...o }));
  const overrideKeySet = new Set(
    nextOverrides.map(o => `${o.date}|${o.classId}`),
  );
  const recordKeySet = new Set(
    existingRecords.map(r => `${r.date}|${r.classId}`),
  );

  let remappedRecordsCount = 0;
  let preservedRecordsCount = 0;

  const ensureArchiveOverride = (
    record: AttendanceRecord,
    slot: ClassSchedule,
  ) => {
    const key = `${record.date}|${record.classId}`;
    if (!overrideKeySet.has(key)) {
      nextOverrides.push({
        id: generateId('ovr'),
        date: record.date,
        classId: record.classId,
        status: record.status,
        courseName: slot.courseName,
        teacherName: slot.teacherName,
        time: slot.time,
        durationMinutes: slot.durationMinutes ?? defaultDuration,
      });
      overrideKeySet.add(key);
    }
    preservedRecordsCount++;
    const courseEntry = removedCoursesMap.get(normalizeCourse(slot.courseName));
    if (courseEntry) {
      courseEntry.preservedRecordsCount++;
    }
  };

  const nextRecords: AttendanceRecord[] = existingRecords.map(record => {
    const remapTarget = remapByOldId.get(record.classId);
    if (remapTarget) {
      const targetKey = `${record.date}|${remapTarget}`;
      if (!recordKeySet.has(targetKey)) {
        recordKeySet.add(targetKey);
        remappedRecordsCount++;
        return { ...record, classId: remapTarget };
      }
      // Collision on exact same date for same course: keep original record & snapshot override
      const oldSlot = removedExistingById.get(record.classId);
      if (oldSlot) {
        ensureArchiveOverride(record, oldSlot);
      }
      return record;
    }

    const droppedSlot = droppedCourseSlotsById.get(record.classId);
    if (droppedSlot) {
      ensureArchiveOverride(record, droppedSlot);
    }
    return record;
  });

  // Also ensure overrides pointing to a remapped slot stay valid
  nextOverrides.forEach(override => {
    const remapTarget = remapByOldId.get(override.classId);
    if (remapTarget) {
      const key = `${override.date}|${remapTarget}`;
      if (!overrideKeySet.has(key)) {
        overrideKeySet.add(key);
        override.classId = remapTarget;
      }
    }
  });

  nextSchedules.sort((a, b) =>
    a.dayOfWeek !== b.dayOfWeek
      ? a.dayOfWeek - b.dayOfWeek
      : a.time.localeCompare(b.time),
  );

  return {
    added,
    updated,
    unchanged,
    removedCourses: Array.from(removedCoursesMap.values()),
    removedSlotsCount: removedExistingById.size,
    remappedRecordsCount,
    preservedRecordsCount,
    nextSchedules,
    nextRecords,
    nextOverrides,
  };
}

export function applySchemaMerge(preview: SchemaMergePreview): ClassSchedule[] {
  saveWeeklySchedule(preview.nextSchedules);
  saveAttendanceRecords(preview.nextRecords);
  saveDailyOverrides(preview.nextOverrides);
  syncActiveSemesterSnapshot();
  return preview.nextSchedules;
}
