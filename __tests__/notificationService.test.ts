import { clearAllData } from '../src/services/storage';
import {
  addDayOff,
  toggleCancelClassForDate,
} from '../src/services/attendanceService';
import { getNextClassOccurrence } from '../src/services/notificationService';

describe('notificationService', () => {
  beforeEach(() => {
    clearAllData();
  });

  const schedule = {
    id: 'class-1',
    courseName: 'Mathematics',
    teacherName: '',
    time: '09:00',
    dayOfWeek: 1,
    totalClasses: 0,
    durationMinutes: 60,
    reminderMinutesBefore: 30,
    checkInReminderEnabled: true,
  };

  test('schedules a reminder before class and a check-in at its end', () => {
    const now = new Date(2026, 11, 6, 8, 0);
    const reminder = getNextClassOccurrence(schedule, 'reminder', now);
    const checkIn = getNextClassOccurrence(schedule, 'check-in', now);

    expect(reminder?.date).toBe('2026-12-07');
    expect(new Date(reminder!.timestamp).getHours()).toBe(8);
    expect(new Date(reminder!.timestamp).getMinutes()).toBe(30);
    expect(checkIn?.date).toBe('2026-12-07');
    expect(new Date(checkIn!.timestamp).getHours()).toBe(10);
  });

  test('skips occurrences on a one-off day off', () => {
    addDayOff({ kind: 'date', date: '2026-12-07', label: 'Holiday' });

    const next = getNextClassOccurrence(
      schedule,
      'reminder',
      new Date(2026, 11, 6, 8, 0),
    );

    expect(next?.date).toBe('2026-12-14');
  });

  test('skips a class cancelled for one date', () => {
    toggleCancelClassForDate('2026-12-07', schedule.id);

    const next = getNextClassOccurrence(
      schedule,
      'reminder',
      new Date(2026, 11, 6, 8, 0),
    );

    expect(next?.date).toBe('2026-12-14');
  });

  test('supports reminders that fall on the previous calendar date', () => {
    const earlyClass = {
      ...schedule,
      time: '00:15',
      reminderMinutesBefore: 30,
    };
    const now = new Date(2026, 11, 6, 23, 0);
    const next = getNextClassOccurrence(earlyClass, 'reminder', now);

    expect(next?.date).toBe('2026-12-07');
    expect(new Date(next!.timestamp).getDate()).toBe(6);
  });
});
