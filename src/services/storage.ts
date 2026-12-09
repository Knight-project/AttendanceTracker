import { createMMKV } from 'react-native-mmkv';

export const storage = createMMKV({ id: 'attendance-tracker' });

export interface ClassSchedule {
  id: string;
  courseName: string;
  teacherName: string;
  time: string; // 24-hour "HH:mm", e.g. "09:00"
  dayOfWeek: number; // 0 for Sunday .. 6 for Saturday
  totalClasses: number; // Planned total classes in a semester (0 if unspecified)
  durationMinutes?: number;
  reminderMinutesBefore?: number | null;
  checkInReminderEnabled?: boolean;
}

export type OverrideStatus = 'attended' | 'missed' | 'scheduled' | 'cancelled';

export interface DailyOverride {
  id: string;
  date: string; // YYYY-MM-DD
  classId: string; // Refers to ClassSchedule.id or unique ID for extra class
  status: OverrideStatus;
  courseName?: string;
  teacherName?: string;
  time?: string;
  durationMinutes?: number;
}

export type AttendanceStatus = 'attended' | 'missed';
export type AppearanceMode = 'system' | 'light' | 'dark';

export interface DayOff {
  id: string;
  kind: 'date' | 'weekday';
  date?: string;
  dayOfWeek?: number;
  startsOn?: string;
  label?: string;
}

export interface AttendanceRecord {
  id: string;
  classId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
}

export interface AppSettings {
  attendanceThreshold: number; // e.g., 75 for 75%
  currentSemesterId: string;
  appearanceMode?: AppearanceMode;
  classDurationMinutes?: number;
  tutorialCompleted?: boolean;
}

export interface SemesterData {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  classSchedules: ClassSchedule[];
  attendanceRecords: AttendanceRecord[];
  dailyOverrides: DailyOverride[];
  daysOff?: DayOff[];
}

const KEYS = {
  weeklySchedule: 'weeklySchedule',
  dailyOverrides: 'dailyOverrides',
  attendanceRecords: 'attendanceRecords',
  appSettings: 'appSettings',
  daysOff: 'daysOff',
  semesterPrefix: 'semester_',
} as const;

function readJson<T>(key: string, fallback: T): T {
  const raw = storage.getString(key);
  if (!raw) {
    return fallback;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const saveWeeklySchedule = (schedule: ClassSchedule[]): void => {
  storage.set(KEYS.weeklySchedule, JSON.stringify(schedule));
};

export const getWeeklySchedule = (): ClassSchedule[] => {
  return readJson<ClassSchedule[]>(KEYS.weeklySchedule, []);
};

export const saveDailyOverrides = (overrides: DailyOverride[]): void => {
  storage.set(KEYS.dailyOverrides, JSON.stringify(overrides));
};

export const getDailyOverrides = (): DailyOverride[] => {
  return readJson<DailyOverride[]>(KEYS.dailyOverrides, []);
};

export const saveAttendanceRecords = (records: AttendanceRecord[]): void => {
  storage.set(KEYS.attendanceRecords, JSON.stringify(records));
};

export const getAttendanceRecords = (): AttendanceRecord[] => {
  return readJson<AttendanceRecord[]>(KEYS.attendanceRecords, []);
};

export const saveSettings = (settings: AppSettings): void => {
  storage.set(KEYS.appSettings, JSON.stringify(settings));
};

export const getSettings = (): AppSettings => {
  const settings = readJson<Partial<AppSettings>>(KEYS.appSettings, {});
  const threshold =
    typeof settings.attendanceThreshold === 'number' &&
    !Number.isNaN(settings.attendanceThreshold)
      ? Math.min(100, Math.max(1, settings.attendanceThreshold))
      : 75;
  return {
    attendanceThreshold: threshold,
    currentSemesterId: settings.currentSemesterId ?? '',
    appearanceMode:
      settings.appearanceMode === 'light' || settings.appearanceMode === 'dark'
        ? settings.appearanceMode
        : 'system',
    classDurationMinutes:
      typeof settings.classDurationMinutes === 'number' &&
      Number.isInteger(settings.classDurationMinutes) &&
      settings.classDurationMinutes >= 15 &&
      settings.classDurationMinutes <= 240
        ? settings.classDurationMinutes
        : 60,
    tutorialCompleted: settings.tutorialCompleted === true,
  };
};

export const saveDaysOff = (daysOff: DayOff[]): void => {
  storage.set(KEYS.daysOff, JSON.stringify(daysOff));
};

export const getDaysOff = (): DayOff[] => {
  return readJson<DayOff[]>(KEYS.daysOff, []);
};

export const saveSemesterData = (semester: SemesterData): void => {
  storage.set(`${KEYS.semesterPrefix}${semester.id}`, JSON.stringify(semester));
};

export const getSemesterData = (id: string): SemesterData | undefined => {
  if (!id) {
    return undefined;
  }
  const raw = storage.getString(`${KEYS.semesterPrefix}${id}`);
  if (!raw) {
    return undefined;
  }
  try {
    return JSON.parse(raw) as SemesterData;
  } catch {
    return undefined;
  }
};

export const deleteSemesterData = (id: string): void => {
  if (!id) {
    return;
  }
  storage.remove(`${KEYS.semesterPrefix}${id}`);
};

export const getAllSemesterIds = (): string[] => {
  const keys = storage.getAllKeys();
  return keys
    .filter((key: string) => key.startsWith(KEYS.semesterPrefix))
    .map((key: string) => key.replace(KEYS.semesterPrefix, ''));
};

export const getAllSemesters = (): SemesterData[] => {
  return getAllSemesterIds()
    .map(id => getSemesterData(id))
    .filter((item): item is SemesterData => item !== undefined);
};

export const clearAllData = (): void => {
  storage.clearAll();
};
