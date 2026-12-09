import notifee, {
  AndroidImportance,
  AndroidStyle,
  AuthorizationStatus,
  Event,
  EventType,
  IOSNotificationCategory,
  TimestampTrigger,
  TriggerType,
} from '@notifee/react-native';
import { Platform } from 'react-native';
import {
  AttendanceStatus,
  ClassSchedule,
  getAttendanceRecords,
  getDailyOverrides,
  getDaysOff,
  getSettings,
  getWeeklySchedule,
} from './storage';
import {
  formatDateISO,
  getTodaySchedule,
  markAttendance,
  parseDateISO,
} from './attendanceService';

const CHANNEL_ID = 'class-reminders';
const IOS_CATEGORY_ID = 'class-check-in';
const MAX_PENDING_TRIGGERS = Platform.OS === 'ios' ? 64 : 50;
const NOTIFICATION_PREFIX = 'class-notification:';
const LOOKAHEAD_DAYS = 370;
export type NotificationKind = 'reminder' | 'check-in';

export interface NotificationContentCustomization {
  title?: string;
  body?: string;
  largeIcon?: string;
  style?: {
    type: AndroidStyle.BIGTEXT;
    text: string;
  };
}

const checkInCategory: IOSNotificationCategory = {
  id: IOS_CATEGORY_ID,
  actions: [
    { id: 'attended', title: 'PRESENT' },
    { id: 'missed', title: 'MISSED', destructive: true },
  ],
};

function isAuthorized(status: AuthorizationStatus): boolean {
  return (
    status === AuthorizationStatus.AUTHORIZED ||
    status === AuthorizationStatus.PROVISIONAL
  );
}

function matchesDayOff(date: Date, dateString: string): boolean {
  const dayOfWeek = date.getDay();
  return getDaysOff().some(
    dayOff =>
      (dayOff.kind === 'date' && dayOff.date === dateString) ||
      (dayOff.kind === 'weekday' &&
        dayOff.dayOfWeek === dayOfWeek &&
        (!dayOff.startsOn || dateString >= dayOff.startsOn)),
  );
}

function isClassCancelled(classId: string, dateString: string): boolean {
  return getDailyOverrides().some(
    override =>
      override.classId === classId &&
      override.date === dateString &&
      override.status === 'cancelled',
  );
}

export function getNextClassOccurrence(
  schedule: ClassSchedule,
  kind: NotificationKind,
  fromDate = new Date(),
): { date: string; timestamp: number } | null {
  const [hours, minutes] = schedule.time.split(':').map(Number);
  if (
    !Number.isInteger(hours) ||
    hours < 0 ||
    hours > 23 ||
    !Number.isInteger(minutes) ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }

  const now = fromDate.getTime();
  for (let offset = 0; offset < LOOKAHEAD_DAYS; offset += 1) {
    const occurrence = new Date(fromDate);
    occurrence.setHours(0, 0, 0, 0);
    occurrence.setDate(occurrence.getDate() + offset);
    if (occurrence.getDay() !== schedule.dayOfWeek) {
      continue;
    }

    const date = formatDateISO(occurrence);
    if (
      matchesDayOff(occurrence, date) ||
      isClassCancelled(schedule.id, date)
    ) {
      continue;
    }

    occurrence.setHours(hours, minutes, 0, 0);
    const timestamp =
      kind === 'reminder'
        ? occurrence.getTime() -
          (schedule.reminderMinutesBefore ?? 0) * 60_000
        : occurrence.getTime() +
          (schedule.durationMinutes ??
            getSettings().classDurationMinutes ??
            60) *
            60_000;

    if (timestamp > now) {
      return { date, timestamp };
    }
  }

  return null;
}

function notificationId(
  classId: string,
  kind: NotificationKind,
  date: string,
): string {
  return `${NOTIFICATION_PREFIX}${kind}:${classId}:${date}`;
}

function notificationKind(
  value: string | object | number | undefined,
): NotificationKind | null {
  return value === 'reminder' || value === 'check-in' ? value : null;
}

async function configureNotifications(): Promise<void> {
  await notifee.createChannel({
    id: CHANNEL_ID,
    name: 'Class reminders',
    importance: AndroidImportance.HIGH,
    sound: 'class_ring',
    vibration: true,
  });
  if (Platform.OS === 'ios') {
    await notifee.setNotificationCategories([checkInCategory]);
  }
}

async function clearScheduledClassNotifications(): Promise<void> {
  const triggers = await notifee.getTriggerNotifications();
  const classTriggers = triggers.filter(trigger =>
    trigger.notification.id?.startsWith(NOTIFICATION_PREFIX),
  );
  await Promise.all(
    classTriggers.map(trigger =>
      notifee.cancelTriggerNotification(trigger.notification.id!),
    ),
  );
}

async function scheduleOccurrence(
  schedule: ClassSchedule,
  kind: NotificationKind,
  afterDate = new Date(),
): Promise<void> {
  const occurrence = getNextClassOccurrence(schedule, kind, afterDate);
  if (!occurrence) {
    return;
  }

  const trigger: TimestampTrigger = {
    type: TriggerType.TIMESTAMP,
    timestamp: occurrence.timestamp,
  };
  const checkIn = kind === 'check-in';
  const leadTime = schedule.reminderMinutesBefore ?? 0;
  const title = checkIn
    ? `Class Check-in: ${schedule.courseName}`
    : `Upcoming Class: ${schedule.courseName}`;

  const bodyText = checkIn
    ? `Class has ended. Tap below or open app to check in for ${schedule.courseName} and maintain your ${getSettings().attendanceThreshold}% target.`
    : `Your class ${schedule.courseName}${schedule.teacherName ? ` with ${schedule.teacherName}` : ''} starts in ${leadTime} minute${leadTime === 1 ? '' : 's'}. Time to get ready!`;

  await notifee.createTriggerNotification(
    {
      id: notificationId(schedule.id, kind, occurrence.date),
      title,
      body: bodyText,
      data: {
        classId: schedule.id,
        kind,
        occurrenceDate: occurrence.date,
      },
      android: {
        channelId: CHANNEL_ID,
        color: '#F2545B',
        pressAction: { id: 'default' },
        style: {
          type: AndroidStyle.BIGTEXT,
          text: bodyText,
        },
        smallIcon: 'ic_launcher',
        // Note: For Android 12+, specifying lights/vibration/badge enhances notification presence
        importance: AndroidImportance.HIGH,
        lights: ['#F2545B', 300, 600],
        vibrationPattern: [300, 500],
        ...(checkIn
          ? {
              actions: [
                {
                  title: 'PRESENT',
                  pressAction: { id: 'attended' },
                },
                {
                  title: 'MISSED',
                  pressAction: { id: 'missed' },
                },
              ],
            }
          : {
              actions: [
                {
                  title: 'DISMISS',
                  pressAction: { id: 'default' },
                },
              ],
            }),
      },
      ios: {
        sound: 'class_ring.wav',
        interruptionLevel: 'timeSensitive',
        ...(checkIn ? { categoryId: IOS_CATEGORY_ID } : {}),
      },
    },
    trigger,
  );
}

async function scheduleNextOccurrence(
  classId: string,
  kind: NotificationKind,
  afterDate: string,
): Promise<void> {
  const schedule = getWeeklySchedule().find(item => item.id === classId);
  if (!schedule) {
    return;
  }
  const nextDay = parseDateISO(afterDate);
  nextDay.setDate(nextDay.getDate() + 1);
  nextDay.setHours(0, 0, 0, 0);
  await scheduleOccurrence(schedule, kind, nextDay);
}

export async function requestClassNotificationPermission(): Promise<boolean> {
  const settings = await notifee.requestPermission();
  if (!isAuthorized(settings.authorizationStatus)) {
    return false;
  }
  await configureNotifications();
  return true;
}

export async function syncClassNotifications(): Promise<void> {
  const settings = await notifee.getNotificationSettings();
  if (!isAuthorized(settings.authorizationStatus)) {
    await clearScheduledClassNotifications();
    return;
  }

  const schedules = getWeeklySchedule();
  const activeSchedules = schedules.filter(
    schedule =>
      (schedule.reminderMinutesBefore ?? 0) > 0 ||
      schedule.checkInReminderEnabled === true,
  );
  const requiredTriggers = activeSchedules.reduce(
    (count, schedule) =>
      count +
      Number((schedule.reminderMinutesBefore ?? 0) > 0) +
      Number(schedule.checkInReminderEnabled === true),
    0,
  );
  const existingTriggers = await notifee.getTriggerNotifications();
  const otherTriggers = existingTriggers.filter(
    trigger =>
      !trigger.notification.id?.startsWith(NOTIFICATION_PREFIX),
  ).length;
  if (otherTriggers + requiredTriggers > MAX_PENDING_TRIGGERS) {
    throw new Error(
      `The phone can hold ${MAX_PENDING_TRIGGERS} scheduled notifications. Disable a few class reminders and try again.`,
    );
  }

  await clearScheduledClassNotifications();
  await configureNotifications();

  for (const schedule of activeSchedules) {
    if ((schedule.reminderMinutesBefore ?? 0) > 0) {
      await scheduleOccurrence(schedule, 'reminder');
    }
    if (schedule.checkInReminderEnabled) {
      await scheduleOccurrence(schedule, 'check-in');
    }
  }
}

async function handleAttendanceAction(
  classId: string,
  date: string,
  status: AttendanceStatus,
): Promise<void> {
  const schedule = getWeeklySchedule().find(item => item.id === classId);
  if (!schedule) {
    return;
  }
  const item = getTodaySchedule(
    date,
    [schedule],
    getDailyOverrides(),
    getAttendanceRecords(),
    getSettings().attendanceThreshold,
  ).find(entry => entry.id === classId);
  if (!item || item.isCancelled) {
    return;
  }
  markAttendance(classId, date, status);
}

export async function handleClassNotificationEvent(
  event: Event,
): Promise<void> {
  const { notification, pressAction } = event.detail;
  const classId = notification?.data?.classId;
  const kind = notificationKind(notification?.data?.kind);
  const date = notification?.data?.occurrenceDate;
  if (
    typeof classId !== 'string' ||
    !kind ||
    typeof date !== 'string'
  ) {
    return;
  }

  if (
    event.type === EventType.ACTION_PRESS &&
    kind === 'check-in' &&
    (pressAction?.id === 'attended' || pressAction?.id === 'missed')
  ) {
    await handleAttendanceAction(classId, date, pressAction.id);
    return;
  }

  if (event.type === EventType.DELIVERED) {
    await scheduleNextOccurrence(classId, kind, date);
  }
}

export function registerClassNotificationBackgroundHandler(): void {
  notifee.onBackgroundEvent(handleClassNotificationEvent);
}
