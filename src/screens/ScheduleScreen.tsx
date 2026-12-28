import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useColorScheme } from 'nativewind';

import { AppNavigationProp } from '../navigation/AppNavigator';
import {
  ClassSchedule,
  DayOff,
  getDaysOff,
  getSettings,
  getWeeklySchedule,
} from '../services/storage';
import {
  addClassSchedule,
  addDayOff,
  DAYS_OF_WEEK,
  DayOffDisplayGroup,
  deleteClassSchedule,
  deleteDaysOffBatch,
  formatDateISO,
  formatDisplayDate,
  formatTimeDisplay,
  formatTimeRange,
  groupConsecutiveDaysOff,
  parseDateISO,
  SHORT_DAYS_OF_WEEK,
  updateClassSchedule,
} from '../services/attendanceService';
import {
  requestClassNotificationPermission,
  syncClassNotifications,
} from '../services/notificationService';
import {
  applySchemaMerge,
  parseRoutineSchema,
  previewSchemaMerge,
  SCHEMA_PROMPT_TEMPLATE,
  SchemaMergePreview,
} from '../services/schemaService';
import Header from '../components/Header';
import Input, { TextInputHandle } from '../components/Input';
import Button from '../components/Button';
import DropdownPicker from '../components/DropdownPicker';
import TimePicker from '../components/TimePicker';
import AnimatedEntry from '../components/AnimatedEntry';
import Icon from '../components/Icon';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/Card';
import EmptyState from '../components/EmptyState';

const DAY_ITEMS = DAYS_OF_WEEK.map((label, idx) => ({
  label,
  value: String(idx),
}));

const SCHEDULE_VIEW_ITEMS = [
  { label: 'All days', value: 'all' },
  ...DAYS_OF_WEEK.map((label, idx) => ({
    label,
    value: String(idx),
  })),
  { label: 'Sort by class name', value: 'sort-name' },
];

const WEEKDAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function formatDateRangeLabel(startISO: string, endISO: string): string {
  if (startISO === endISO) {
    return formatDisplayDate(startISO);
  }
  const start = parseDateISO(startISO);
  const end = parseDateISO(endISO);
  const startStr = start.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
  const endStr = end.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${startStr} – ${endStr}`;
}

const ScheduleScreen: React.FC = () => {
  const navigation = useNavigation<AppNavigationProp<'Schedule'>>();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [schedules, setSchedules] = useState<ClassSchedule[]>([]);
  const [daysOff, setDaysOff] = useState<DayOff[]>([]);
  const [scheduleViewFilter, setScheduleViewFilter] = useState<string>('all');

  const [showClassModal, setShowClassModal] = useState(false);
  const [formStep, setFormStep] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [courseName, setCourseName] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState<string>(
    String(new Date().getDay()),
  );
  const [time, setTime] = useState('09:00');
  const [totalClasses, setTotalClasses] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState<
    number | null
  >(null);
  const [checkInReminderEnabled, setCheckInReminderEnabled] = useState(false);
  const [courseError, setCourseError] = useState('');
  const courseInputRef = useRef<TextInputHandle | null>(null);

  const [showDaysOffModal, setShowDaysOffModal] = useState(false);
  const [dayOffKind, setDayOffKind] = useState<'date' | 'weekday'>('date');
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());
  const [draftOffDates, setDraftOffDates] = useState<Set<string>>(new Set());
  const [dayOffWeekday, setDayOffWeekday] = useState(
    String(new Date().getDay()),
  );
  const [dayOffLabel, setDayOffLabel] = useState('');

  const [showSchemaOptionsModal, setShowSchemaOptionsModal] = useState(false);
  const [showPasteSchemaModal, setShowPasteSchemaModal] = useState(false);
  const [schemaInput, setSchemaInput] = useState('');
  const [schemaErrors, setSchemaErrors] = useState<string[]>([]);
  const [schemaWarnings, setSchemaWarnings] = useState<string[]>([]);
  const [schemaPreview, setSchemaPreview] = useState<SchemaMergePreview | null>(null);
  const [schemaCopied, setSchemaCopied] = useState(false);

  const loadSchedules = useCallback(() => {
    setSchedules(getWeeklySchedule());
    setDaysOff(getDaysOff());
    setDurationMinutes(getSettings().classDurationMinutes ?? 60);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSchedules();
    }, [loadSchedules]),
  );

  const focusCourseInput = () => {
    setTimeout(() => {
      courseInputRef.current?.focus();
    }, 120);
  };

  const resetForm = () => {
    setEditingId(null);
    setFormStep(0);
    setCourseName('');
    setTeacherName('');
    setDayOfWeek(String(new Date().getDay()));
    setTime('09:00');
    setTotalClasses('');
    setDurationMinutes(getSettings().classDurationMinutes ?? 60);
    setReminderMinutesBefore(null);
    setCheckInReminderEnabled(false);
    setCourseError('');
  };

  const openAddClassModal = () => {
    resetForm();
    setShowClassModal(true);
    focusCourseInput();
  };

  const closeClassModal = () => {
    setShowClassModal(false);
    resetForm();
  };

  const handleSave = async (skipOptional = false) => {
    if (!courseName.trim()) {
      setCourseError('Please enter a course name.');
      setFormStep(0);
      focusCourseInput();
      return;
    }

    const parsedTotal =
      !skipOptional && totalClasses.trim() ? Number(totalClasses.trim()) : 0;
    if (
      !skipOptional &&
      totalClasses.trim() &&
      (!Number.isInteger(parsedTotal) || parsedTotal < 1)
    ) {
      Alert.alert(
        'Check planned classes',
        'Enter a whole number greater than zero, or leave it blank.',
      );
      setFormStep(2);
      return;
    }

    const parsedDay = Number(dayOfWeek);
    const safeDay =
      !Number.isNaN(parsedDay) && parsedDay >= 0 && parsedDay <= 6
        ? parsedDay
        : 1;
    const savedDuration = skipOptional
      ? getSettings().classDurationMinutes ?? 60
      : durationMinutes;
    const savedReminder = skipOptional ? null : reminderMinutesBefore;
    const savedCheckIn = skipOptional ? false : checkInReminderEnabled;

    try {
      const saved = editingId
        ? updateClassSchedule({
            id: editingId,
            courseName,
            teacherName,
            dayOfWeek: safeDay,
            time,
            totalClasses: parsedTotal,
            durationMinutes: savedDuration,
            reminderMinutesBefore: savedReminder,
            checkInReminderEnabled: savedCheckIn,
          })
        : addClassSchedule({
            courseName,
            teacherName,
            dayOfWeek: safeDay,
            time,
            totalClasses: parsedTotal,
            durationMinutes: savedDuration,
            reminderMinutesBefore: savedReminder,
            checkInReminderEnabled: savedCheckIn,
          });
      setSchedules(saved);
      if (savedReminder !== null || savedCheckIn) {
        const permissionGranted = await requestClassNotificationPermission();
        if (!permissionGranted) {
          Alert.alert(
            'Notifications are off',
            'The class was saved, but reminders need notification permission on this device.',
          );
        }
      }
      await syncClassNotifications();
      closeClassModal();
    } catch (error) {
      Alert.alert(
        'Could not save reminders',
        error instanceof Error ? error.message : 'Please try again.',
      );
    }
  };

  const handleEdit = (cls: ClassSchedule) => {
    setEditingId(cls.id);
    setCourseName(cls.courseName);
    setTeacherName(cls.teacherName);
    setDayOfWeek(String(cls.dayOfWeek));
    setTime(cls.time);
    setTotalClasses(cls.totalClasses > 0 ? String(cls.totalClasses) : '');
    setDurationMinutes(
      cls.durationMinutes ?? getSettings().classDurationMinutes ?? 60,
    );
    setReminderMinutesBefore(cls.reminderMinutesBefore ?? null);
    setCheckInReminderEnabled(cls.checkInReminderEnabled ?? false);
    setFormStep(0);
    setCourseError('');
    setShowClassModal(true);
    focusCourseInput();
  };

  const handleDelete = (cls: ClassSchedule) => {
    Alert.alert(
      'Delete Class',
      `Remove "${cls.courseName}" (${
        DAYS_OF_WEEK[cls.dayOfWeek]
      } at ${formatTimeDisplay(cls.time)}) and its attendance records?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            const next = deleteClassSchedule(cls.id);
            setSchedules(next);
            syncClassNotifications().catch(error =>
              Alert.alert(
                'Could not update reminders',
                error instanceof Error ? error.message : 'Please try again.',
              ),
            );
            if (editingId === cls.id) {
              closeClassModal();
            }
          },
        },
      ],
    );
  };

  const advanceForm = () => {
    if (formStep === 0 && !courseName.trim()) {
      setCourseError('Please enter a course name.');
      focusCourseInput();
      return;
    }
    setCourseError('');
    setFormStep(step => Math.min(step + 1, 2));
  };

  const openDaysOffModal = () => {
    const now = new Date();
    setCalendarYear(now.getFullYear());
    setCalendarMonth(now.getMonth());
    const existingDates = new Set(
      daysOff
        .filter(
          (item): item is DayOff & { date: string } =>
            item.kind === 'date' && typeof item.date === 'string',
        )
        .map(item => item.date),
    );
    setDraftOffDates(existingDates);
    setDayOffKind('date');
    setDayOffLabel('');
    setShowDaysOffModal(true);
  };

  const shiftCalendarMonth = (delta: number) => {
    const d = new Date(calendarYear, calendarMonth + delta, 1);
    setCalendarYear(d.getFullYear());
    setCalendarMonth(d.getMonth());
  };

  const toggleDraftOffDate = (dateISO: string) => {
    setDraftOffDates(prev => {
      const next = new Set(prev);
      if (next.has(dateISO)) {
        next.delete(dateISO);
      } else {
        next.add(dateISO);
      }
      return next;
    });
  };

  const handleSaveCalendarDaysOff = () => {
    const existingDateEntries = daysOff.filter(
      (item): item is DayOff & { date: string } =>
        item.kind === 'date' && typeof item.date === 'string',
    );
    const existingDateSet = new Set(existingDateEntries.map(item => item.date));

    const toRemoveIds = existingDateEntries
      .filter(item => !draftOffDates.has(item.date))
      .map(item => item.id);
    if (toRemoveIds.length > 0) {
      deleteDaysOffBatch(toRemoveIds);
    }

    const toAddDates = Array.from(draftOffDates)
      .filter(date => !existingDateSet.has(date))
      .sort();
    for (const date of toAddDates) {
      addDayOff({
        kind: 'date',
        date,
        label: dayOffLabel.trim() || undefined,
      });
    }

    setDaysOff(getDaysOff());
    setDayOffLabel('');
    setShowDaysOffModal(false);
    syncClassNotifications().catch(error =>
      Alert.alert(
        'Could not update reminders',
        error instanceof Error ? error.message : 'Please try again.',
      ),
    );
  };

  const handleAddWeeklyDayOff = () => {
    try {
      const next = addDayOff({
        kind: 'weekday',
        dayOfWeek: Number(dayOffWeekday),
        startsOn: formatDateISO(new Date()),
        label: dayOffLabel.trim() || undefined,
      });
      setDaysOff(next);
      setDayOffLabel('');
      setShowDaysOffModal(false);
      syncClassNotifications().catch(error =>
        Alert.alert(
          'Could not update reminders',
          error instanceof Error ? error.message : 'Please try again.',
        ),
      );
    } catch (error) {
      Alert.alert(
        'Could not add day off',
        error instanceof Error ? error.message : 'Please check the details.',
      );
    }
  };

  const handleDeleteDayOffGroup = (group: DayOffDisplayGroup) => {
    const ids = group.items.map(item => item.id);
    const next = deleteDaysOffBatch(ids);
    setDaysOff(next);
    syncClassNotifications().catch(error =>
      Alert.alert(
        'Could not update reminders',
        error instanceof Error ? error.message : 'Please try again.',
      ),
    );
  };

  const openSchemaOptions = () => {
    setSchemaCopied(false);
    setShowSchemaOptionsModal(true);
  };

  const handleCopySchemaPrompt = () => {
    Clipboard.setString(SCHEMA_PROMPT_TEMPLATE);
    setSchemaCopied(true);
    Alert.alert(
      'Prompt copied',
      'Paste it into any AI along with your routine PNG, add your classes at the very end, and copy back the JSON response.',
      [{ text: 'OK', onPress: () => setShowSchemaOptionsModal(false) }],
    );
  };

  const openPasteSchemaModal = () => {
    setShowSchemaOptionsModal(false);
    setSchemaInput('');
    setSchemaErrors([]);
    setSchemaWarnings([]);
    setSchemaPreview(null);
    setShowPasteSchemaModal(true);
  };

  const closePasteSchemaModal = () => {
    setShowPasteSchemaModal(false);
    setSchemaPreview(null);
    setSchemaErrors([]);
    setSchemaWarnings([]);
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await Clipboard.getString();
      if (!text.trim()) {
        Alert.alert('Clipboard is empty', 'Copy the AI JSON response first.');
        return;
      }
      setSchemaInput(text);
      setSchemaErrors([]);
      setSchemaWarnings([]);
    } catch {
      Alert.alert(
        'Could not read clipboard',
        'Long-press inside the text box and tap Paste instead.',
      );
    }
  };

  const handlePreviewSchema = () => {
    const parsed = parseRoutineSchema(schemaInput);
    if (!parsed.ok) {
      setSchemaErrors(parsed.errors);
      setSchemaWarnings(parsed.warnings);
      setSchemaPreview(null);
      return;
    }
    setSchemaErrors([]);
    setSchemaWarnings(parsed.warnings);
    setSchemaPreview(previewSchemaMerge(parsed.classes));
  };

  const handleApplySchema = async () => {
    if (!schemaPreview) {
      return;
    }
    try {
      const next = applySchemaMerge(schemaPreview);
      setSchedules(next);
      const hasAnyReminders = next.some(
        cls => cls.reminderMinutesBefore != null || cls.checkInReminderEnabled,
      );
      if (hasAnyReminders) {
        const permissionGranted = await requestClassNotificationPermission();
        if (!permissionGranted) {
          Alert.alert(
            'Notifications are off',
            'Your routine was updated, but reminders need notification permission on this device.',
          );
        }
      }
      await syncClassNotifications();
      const summaryParts: string[] = [];
      if (schemaPreview.added.length > 0) {
        summaryParts.push(`${schemaPreview.added.length} added`);
      }
      if (schemaPreview.updated.length > 0) {
        summaryParts.push(`${schemaPreview.updated.length} updated`);
      }
      if (schemaPreview.removedCourses.length > 0) {
        summaryParts.push(
          `${schemaPreview.removedCourses.length} removed (records kept)`,
        );
      }
      closePasteSchemaModal();
      Alert.alert(
        'Routine updated',
        summaryParts.length > 0
          ? summaryParts.join(' · ')
          : 'All classes are already up to date.',
      );
    } catch (error) {
      Alert.alert(
        'Could not apply schema',
        error instanceof Error ? error.message : 'Please try again.',
      );
    }
  };

  const groupedDaysOff = useMemo(
    () => groupConsecutiveDaysOff(daysOff),
    [daysOff],
  );

  const filteredSchedules = useMemo(() => {
    if (scheduleViewFilter === 'sort-name') {
      return [...schedules].sort((a, b) => {
        const nameCmp = a.courseName.localeCompare(b.courseName);
        if (nameCmp !== 0) {
          return nameCmp;
        }
        return a.dayOfWeek !== b.dayOfWeek
          ? a.dayOfWeek - b.dayOfWeek
          : a.time.localeCompare(b.time);
      });
    }
    const dayIndex =
      scheduleViewFilter === 'all' ? 'all' : Number(scheduleViewFilter);
    const base =
      dayIndex === 'all'
        ? schedules
        : schedules.filter(s => s.dayOfWeek === dayIndex);
    return [...base].sort((a, b) =>
      a.dayOfWeek !== b.dayOfWeek
        ? a.dayOfWeek - b.dayOfWeek
        : a.time.localeCompare(b.time),
    );
  }, [schedules, scheduleViewFilter]);

  const calendarCells = useMemo(() => {
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const firstWeekday = new Date(calendarYear, calendarMonth, 1).getDay();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(day);
    }
    return cells;
  }, [calendarYear, calendarMonth]);

  const calendarMonthLabel = new Date(
    calendarYear,
    calendarMonth,
    1,
  ).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <SafeAreaView
      className="flex-1 bg-zinc-50 dark:bg-zinc-950"
      edges={['top', 'bottom']}
    >
      <Header
        title="Weekly Routine"
        subtitle={`${schedules.length} scheduled class${
          schedules.length === 1 ? '' : 'es'
        }`}
      />

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >

        <View className="p-4 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 mb-5">
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-1 mr-3">
              <Text className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Days off
              </Text>
              <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Classes on these dates are cancelled and excluded from attendance.
              </Text>
            </View>
          </View>

          <Button
            title="Edit off days"
            variant="outline"
            onPress={openDaysOffModal}
            icon="calendar"
          />

          {groupedDaysOff.length > 0 ? (
            <View className="mt-3">
              {groupedDaysOff.map(group => {
                let title = '';
                let subtitle = '';
                if (
                  group.kind === 'date-range' &&
                  group.startDate &&
                  group.endDate
                ) {
                  title = formatDateRangeLabel(group.startDate, group.endDate);
                  const count = group.items.length;
                  subtitle =
                    count > 1
                      ? `${count} consecutive days${
                          group.label ? ` · ${group.label}` : ''
                        }`
                      : group.label ?? '';
                } else {
                  title = `Every ${DAYS_OF_WEEK[group.dayOfWeek ?? 0]}`;
                  subtitle = group.label ?? '';
                }

                return (
                  <View
                    key={group.key}
                    className="flex-row items-center py-2.5 border-t border-zinc-100 dark:border-zinc-800"
                  >
                    <View className="flex-1 mr-2">
                      <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                        {title}
                      </Text>
                      {subtitle ? (
                        <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                          {subtitle}
                        </Text>
                      ) : null}
                    </View>
                    <TouchableOpacity
                      onPress={() => handleDeleteDayOffGroup(group)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove day off ${title}`}
                      className="w-8 h-8 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center"
                    >
                      <Icon name="trash" size={14} color="#71717a" />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>

        <View className="flex-row items-end justify-between mb-3">
          <View>
            <Text className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Your routine
            </Text>
            <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {schedules.length} weekly class
              {schedules.length === 1 ? '' : 'es'}
            </Text>
          </View>
          <Icon name="routine" size={20} color="#71717a" />
        </View>

        <DropdownPicker
          label="View & sort"
          selectedValue={scheduleViewFilter}
          onValueChange={setScheduleViewFilter}
          items={SCHEDULE_VIEW_ITEMS}
        />

        {filteredSchedules.length === 0 ? (
          <Card>
            <EmptyState message="No classes scheduled for this filter." />
          </Card>
        ) : (
          filteredSchedules.map(cls => (
            <AnimatedEntry key={cls.id}>
              <Card className="mb-2.5">
                <View className="flex-row items-center px-4 py-4">
                  {/* Day + time pill */}
                  <View className="mr-4 items-center">
                    <Text className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400 dark:text-zinc-500">
                      {SHORT_DAYS_OF_WEEK[cls.dayOfWeek]}
                    </Text>
                    <Text className="text-base font-bold text-zinc-900 dark:text-zinc-50 mt-0.5 tabular-nums">
                      {formatTimeDisplay(cls.time)}
                    </Text>
                    <Text className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                      {cls.durationMinutes ?? getSettings().classDurationMinutes ?? 60}m
                    </Text>
                  </View>

                  {/* Thin separator */}
                  <View className="w-px h-10 bg-zinc-100 dark:bg-zinc-800 mr-4" />

                  {/* Course info */}
                  <View className="flex-1 mr-2">
                    <Text className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 leading-tight">
                      {cls.courseName}
                    </Text>
                    {cls.teacherName ? (
                      <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {cls.teacherName}
                      </Text>
                    ) : null}
                    {(cls.reminderMinutesBefore != null || cls.checkInReminderEnabled) ? (
                      <View className="flex-row items-center mt-1.5 gap-1.5 flex-wrap">
                        {cls.reminderMinutesBefore != null && (
                          <View className="flex-row items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800">
                            <Icon name="clock" size={12} color="#71717a" />
                            <Text className="text-[12px] text-zinc-500 dark:text-zinc-400">
                              {cls.reminderMinutesBefore}m before
                            </Text>
                          </View>
                        )}
                        {cls.checkInReminderEnabled && (
                          <View className="flex-row items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800">
                            <Icon name="check" size={12} color="#71717a" />
                            <Text className="text-[12px] text-zinc-500 dark:text-zinc-400">
                              Check-in
                            </Text>
                          </View>
                        )}
                      </View>
                    ) : null}
                  </View>

                  {/* Actions */}
                  <View className="flex-row gap-1">
                    <TouchableOpacity
                      onPress={() => handleEdit(cls)}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${cls.courseName}`}
                      className="w-8 h-8 rounded-md items-center justify-center bg-zinc-100 dark:bg-zinc-800"
                    >
                      <Icon name="edit" size={14} color="#71717a" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDelete(cls)}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${cls.courseName}`}
                      className="w-8 h-8 rounded-md items-center justify-center bg-zinc-100 dark:bg-zinc-800"
                    >
                      <Icon name="trash" size={14} color="#71717a" />
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            </AnimatedEntry>
          ))
        )}
      </ScrollView>

      {/* Floating Add Schema + Add Class buttons — stacked above the nav bar */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          bottom: 100,
          right: 16,
          left: 16,
          alignItems: 'flex-end',
          gap: 10,
        }}
      >
        <TouchableOpacity
          onPress={openSchemaOptions}
          accessibilityRole="button"
          accessibilityLabel="Add schema"
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: isDark ? '#27272a' : '#ffffff',
            borderColor: isDark ? '#3f3f46' : '#e4e4e7',
            borderWidth: 1,
            borderRadius: 999,
            paddingVertical: 11,
            paddingHorizontal: 18,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.14,
            shadowRadius: 8,
            elevation: 4,
          }}
        >
          <Icon name="schema" size={15} color={isDark ? '#fafafa' : '#18181b'} />
          <Text
            style={{
              fontSize: 13,
              fontWeight: '700',
              color: isDark ? '#fafafa' : '#18181b',
              marginLeft: 6,
            }}
          >
            Add schema
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={openAddClassModal}
          accessibilityRole="button"
          accessibilityLabel="Add a class"
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: isDark ? '#fafafa' : '#18181b',
            borderRadius: 999,
            paddingVertical: 12,
            paddingHorizontal: 20,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.18,
            shadowRadius: 10,
            elevation: 6,
          }}
        >
          <Icon name="plus" size={15} color={isDark ? '#18181b' : '#fafafa'} />
          <Text style={{ fontSize: 13, fontWeight: '700', color: isDark ? '#18181b' : '#fafafa', marginLeft: 6 }}>
            Add class
          </Text>
        </TouchableOpacity>
      </View>

      {/* Add Schema Options Popup */}
      <Modal
        visible={showSchemaOptionsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSchemaOptionsModal(false)}
      >
        <Pressable
          onPress={() => setShowSchemaOptionsModal(false)}
          className="flex-1 bg-black/50 justify-center px-5"
        >
          <Pressable
            onPress={() => {}}
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5"
          >
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Import routine schema
              </Text>
              <TouchableOpacity
                onPress={() => setShowSchemaOptionsModal(false)}
                accessibilityRole="button"
                accessibilityLabel="Close schema menu"
                className="w-8 h-8 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center"
              >
                <Icon name="close" size={15} color="#71717a" />
              </TouchableOpacity>
            </View>
            <Text className="text-xs text-zinc-500 dark:text-zinc-400 mb-4 leading-relaxed">
              Use any AI app to convert your routine PNG into a JSON schema, then paste it here to populate or update your classes without losing past attendance.
            </Text>

            <TouchableOpacity
              onPress={handleCopySchemaPrompt}
              accessibilityRole="button"
              accessibilityLabel="Copy schema prompt"
              activeOpacity={0.85}
              className="flex-row items-start p-4 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 mb-3"
            >
              <View className="w-9 h-9 rounded-lg bg-zinc-900 dark:bg-zinc-50 items-center justify-center mr-3 mt-0.5">
                <Icon
                  name={schemaCopied ? 'check' : 'copy'}
                  size={16}
                  color={isDark ? '#18181b' : '#fafafa'}
                />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  {schemaCopied ? 'Prompt copied!' : 'Copy schema prompt'}
                </Text>
                <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                  Paste in ChatGPT/Gemini/Claude with your routine PNG, type your classes at the very end, and copy back the JSON. Defaults: 5 min reminder + check-in ON.
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={openPasteSchemaModal}
              accessibilityRole="button"
              accessibilityLabel="Paste schema"
              activeOpacity={0.85}
              className="flex-row items-start p-4 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60"
            >
              <View className="w-9 h-9 rounded-lg bg-zinc-200 dark:bg-zinc-700 items-center justify-center mr-3 mt-0.5">
                <Icon
                  name="paste"
                  size={16}
                  color={isDark ? '#fafafa' : '#18181b'}
                />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  Paste schema
                </Text>
                <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                  Extra text around the JSON is ignored automatically. Existing progress is matched by course name and preserved.
                </Text>
              </View>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Paste & Preview Schema Modal */}
      <Modal
        visible={showPasteSchemaModal}
        transparent
        animationType="slide"
        onRequestClose={closePasteSchemaModal}
      >
        <View style={styles.modalOuter}>
          <Pressable
            onPress={closePasteSchemaModal}
            style={StyleSheet.absoluteFill}
            className="bg-black/50"
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalKav}
          >
            <View
              style={styles.modalSheet}
              className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 px-5 pt-4 pb-6"
            >
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <View className="flex-row items-center justify-between mb-1">
                  <Text className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                    {schemaPreview ? 'Review changes' : 'Paste schema'}
                  </Text>
                  <TouchableOpacity
                    onPress={closePasteSchemaModal}
                    accessibilityRole="button"
                    accessibilityLabel="Close paste schema"
                    className="w-8 h-8 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center"
                  >
                    <Icon name="close" size={15} color="#71717a" />
                  </TouchableOpacity>
                </View>

                {!schemaPreview ? (
                  <>
                    <Text className="text-xs text-zinc-500 dark:text-zinc-400 mb-3 leading-relaxed">
                      Paste the full response from your AI. Surrounding text and markdown fences are stripped automatically.
                    </Text>

                    <View className="flex-row justify-end mb-2">
                      <TouchableOpacity
                        onPress={handlePasteFromClipboard}
                        accessibilityRole="button"
                        className="flex-row items-center px-3 py-1.5 rounded-md bg-zinc-100 dark:bg-zinc-800"
                      >
                        <Icon
                          name="paste"
                          size={13}
                          color={isDark ? '#fafafa' : '#18181b'}
                        />
                        <Text className="text-xs font-medium text-zinc-900 dark:text-zinc-50 ml-1.5">
                          Paste from clipboard
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <TextInput
                      value={schemaInput}
                      onChangeText={text => {
                        setSchemaInput(text);
                        if (schemaErrors.length > 0) {
                          setSchemaErrors([]);
                        }
                      }}
                      placeholder={'{\n  "classes": [\n    {\n      "courseName": "CSE 101",\n      "dayOfWeek": 1,\n      "time": "09:00",\n      "durationMinutes": 90\n    }\n  ]\n}'}
                      placeholderTextColor="#a1a1aa"
                      multiline
                      textAlignVertical="top"
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.schemaTextInput}
                      className="border border-zinc-200 dark:border-zinc-700 rounded-lg px-3 py-2.5 text-xs text-zinc-900 dark:text-zinc-50 bg-zinc-50 dark:bg-zinc-950 mb-3"
                    />

                    {schemaErrors.length > 0 ? (
                      <View className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 mb-3">
                        {schemaErrors.map((err, idx) => (
                          <Text
                            key={`${err}-${idx}`}
                            className="text-xs text-red-700 dark:text-red-300 leading-relaxed"
                          >
                            • {err}
                          </Text>
                        ))}
                      </View>
                    ) : null}

                    <View className="flex-row gap-2 mt-1">
                      <Button
                        title="Cancel"
                        variant="secondary"
                        onPress={closePasteSchemaModal}
                        className="flex-1"
                      />
                      <Button
                        title="Preview changes"
                        onPress={handlePreviewSchema}
                        className="flex-1"
                        icon="check"
                      />
                    </View>
                  </>
                ) : (
                  <>
                    <Text className="text-xs text-zinc-500 dark:text-zinc-400 mb-3 leading-relaxed">
                      Courses are matched by name so your attendance history stays intact.
                    </Text>

                    <View className="flex-row flex-wrap gap-2 mb-3">
                      <View className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
                        <Text className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          {schemaPreview.added.length} added
                        </Text>
                      </View>
                      <View className="px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
                        <Text className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                          {schemaPreview.updated.length} updated
                        </Text>
                      </View>
                      <View className="px-2.5 py-1 rounded-md bg-zinc-100 dark:bg-zinc-800">
                        <Text className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                          {schemaPreview.unchanged.length} unchanged
                        </Text>
                      </View>
                      {schemaPreview.removedCourses.length > 0 ? (
                        <View className="px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900">
                          <Text className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                            {schemaPreview.removedCourses.length} removed
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {schemaWarnings.length > 0 ? (
                      <View className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 p-3 mb-3">
                        {schemaWarnings.map((warn, idx) => (
                          <Text
                            key={`${warn}-${idx}`}
                            className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed"
                          >
                            • {warn}
                          </Text>
                        ))}
                      </View>
                    ) : null}

                    <View className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden mb-4">
                      {schemaPreview.nextSchedules.map((cls, idx) => {
                        const isAdded = schemaPreview.added.some(
                          a =>
                            a.courseName === cls.courseName &&
                            a.dayOfWeek === cls.dayOfWeek &&
                            a.time === cls.time,
                        );
                        const isUpdated = schemaPreview.updated.some(
                          u => u.existing.id === cls.id,
                        );
                        const tag = isAdded
                          ? 'New'
                          : isUpdated
                            ? 'Updated'
                            : 'Same';
                        return (
                          <View
                            key={cls.id}
                            className={`flex-row items-center justify-between px-3 py-2.5 ${
                              idx > 0
                                ? 'border-t border-zinc-100 dark:border-zinc-800'
                                : ''
                            }`}
                          >
                            <View className="flex-1 mr-2">
                              <Text className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                                {cls.courseName}
                              </Text>
                              <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                                {SHORT_DAYS_OF_WEEK[cls.dayOfWeek]} ·{' '}
                                {formatTimeDisplay(cls.time)} ·{' '}
                                {cls.durationMinutes ?? 60}m
                                {cls.reminderMinutesBefore != null
                                  ? ` · ${cls.reminderMinutesBefore}m`
                                  : ''}
                                {cls.checkInReminderEnabled ? ' · Check-in' : ''}
                              </Text>
                            </View>
                            <Text
                              className={`text-[11px] font-semibold ${
                                isAdded
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : isUpdated
                                    ? 'text-blue-600 dark:text-blue-400'
                                    : 'text-zinc-400 dark:text-zinc-500'
                              }`}
                            >
                              {tag}
                            </Text>
                          </View>
                        );
                      })}

                      {schemaPreview.removedCourses.map(course => (
                        <View
                          key={`removed-${course.courseName}`}
                          className="flex-row items-center justify-between px-3 py-2.5 border-t border-zinc-100 dark:border-zinc-800 bg-amber-50/50 dark:bg-amber-950/20"
                        >
                          <View className="flex-1 mr-2">
                            <Text className="text-sm font-medium text-zinc-700 dark:text-zinc-300 line-through">
                              {course.courseName}
                            </Text>
                            <Text className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                              Slot removed
                              {course.preservedRecordsCount > 0
                                ? ` · ${course.preservedRecordsCount} record${course.preservedRecordsCount === 1 ? '' : 's'} kept for stats`
                                : ''}
                            </Text>
                          </View>
                          <Text className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            Removed
                          </Text>
                        </View>
                      ))}
                    </View>

                    <View className="flex-row gap-2">
                      <Button
                        title="Back"
                        variant="secondary"
                        onPress={() => setSchemaPreview(null)}
                        className="flex-1"
                        icon="back"
                      />
                      <Button
                        title="Apply schema"
                        onPress={handleApplySchema}
                        className="flex-1"
                        icon="check"
                      />
                    </View>
                  </>
                )}
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Add / Edit Class Modal — keyboard-aware, centers then shifts up */}
      <Modal
        visible={showClassModal}
        transparent
        animationType="slide"
        onRequestClose={closeClassModal}
      >
        <View style={styles.modalOuter}>
          <Pressable
            onPress={closeClassModal}
            style={StyleSheet.absoluteFill}
            className="bg-black/50"
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalKav}
          >
          <View
            style={styles.modalSheet}
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 px-5 pt-4 pb-6"
          >
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {/* Title row */}
                <View className="flex-row items-center justify-between mb-5">
                  <View>
                    <Text className="text-xs font-semibold uppercase tracking-widest text-zinc-400 dark:text-zinc-500">
                      Step {formStep + 1} of 3
                    </Text>
                    <Text className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 mt-0.5">
                      {formStep === 0
                        ? editingId ? 'Edit class' : 'New class'
                        : formStep === 1
                        ? 'Schedule'
                        : 'Preferences'}
                    </Text>
                  </View>
                  <View className="flex-row gap-1.5 items-center">
                    {[0, 1, 2].map(step => (
                      <View
                        key={step}
                        className={`h-1.5 rounded-full ${
                          step === formStep
                            ? 'w-6 bg-zinc-900 dark:bg-zinc-50'
                            : step < formStep
                            ? 'w-3 bg-zinc-400 dark:bg-zinc-500'
                            : 'w-3 bg-zinc-200 dark:bg-zinc-700'
                        }`}
                      />
                    ))}
                  </View>
                </View>

              {formStep === 0 ? (
                <>
                  <Input
                    inputRef={courseInputRef}
                    autoFocus
                    label="Course name"
                    value={courseName}
                    onChangeText={text => {
                      setCourseName(text);
                      if (courseError) {
                        setCourseError('');
                      }
                    }}
                    placeholder="e.g. Mathematics 101"
                    error={courseError}
                  />
                  <Input
                    label="Teacher name · optional"
                    value={teacherName}
                    onChangeText={setTeacherName}
                    placeholder="e.g. Prof. Smith"
                  />
                </>
              ) : null}

              {formStep === 1 ? (
                <>
                  <DropdownPicker
                    label="Day of week"
                    selectedValue={dayOfWeek}
                    onValueChange={setDayOfWeek}
                    items={DAY_ITEMS}
                  />
                  <TimePicker
                    label="Start time"
                    value={time}
                    onChange={setTime}
                  />
                </>
              ) : null}

              {formStep === 2 ? (
                <>
                  <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50 mb-1.5">
                    Class duration
                  </Text>
                  <View className="flex-row flex-wrap gap-2 mb-4">
                    {[30, 45, 60, 75, 90, 120].map(duration => (
                      <TouchableOpacity
                        key={duration}
                        onPress={() => setDurationMinutes(duration)}
                        accessibilityRole="button"
                        accessibilityState={{
                          selected: durationMinutes === duration,
                        }}
                        className={`px-3 py-2 rounded-md border ${
                          durationMinutes === duration
                            ? 'bg-zinc-900 dark:bg-zinc-50 border-zinc-900 dark:border-zinc-50'
                            : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700'
                        }`}
                      >
                        <Text
                          className={`text-xs font-medium ${
                            durationMinutes === duration
                              ? 'text-zinc-50 dark:text-zinc-900'
                              : 'text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {duration} min
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50 mb-1.5">
                    Reminder before class
                  </Text>
                  <View className="flex-row flex-wrap gap-2 mb-4">
                    {[null, 5, 10, 15, 30, 60].map(minutes => {
                      const selected = reminderMinutesBefore === minutes;
                      return (
                        <TouchableOpacity
                          key={minutes ?? 'off'}
                          onPress={() => setReminderMinutesBefore(minutes)}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          className={`px-3 py-2 rounded-md border ${
                            selected
                              ? 'bg-zinc-900 dark:bg-zinc-50 border-zinc-900 dark:border-zinc-50'
                              : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700'
                          }`}
                        >
                          <Text
                            className={`text-xs font-medium ${
                              selected
                                ? 'text-zinc-50 dark:text-zinc-900'
                                : 'text-zinc-600 dark:text-zinc-400'
                            }`}
                          >
                            {minutes === null ? 'Off' : `${minutes} min`}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View className="flex-row items-center justify-between py-3 mb-2 border-t border-zinc-100 dark:border-zinc-800">
                    <View className="flex-1 mr-3">
                      <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                        After-class check-in
                      </Text>
                      <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Get Attended / Missed buttons when class ends.
                      </Text>
                    </View>
                    <Switch
                      value={checkInReminderEnabled}
                      onValueChange={setCheckInReminderEnabled}
                      trackColor={{ false: '#d4d4d8', true: isDark ? '#fafafa' : '#18181b' }}
                      thumbColor={isDark ? '#18181b' : '#ffffff'}
                    />
                  </View>

                  <Input
                    label="Planned classes (optional)"
                    value={totalClasses}
                    onChangeText={setTotalClasses}
                    placeholder="e.g. 40"
                    keyboardType="numeric"
                  />
                </>
              ) : null}

              <View className="flex-row gap-2 mt-2">
                {formStep > 0 ? (
                  <Button
                    title="Back"
                    variant="secondary"
                    onPress={() => setFormStep(step => step - 1)}
                    className="flex-1"
                    icon="back"
                  />
                ) : (
                  <Button
                    title="Cancel"
                    variant="secondary"
                    onPress={closeClassModal}
                    className="flex-1"
                    icon="close"
                  />
                )}
                <Button
                  title={
                    formStep < 2
                      ? 'Continue'
                      : editingId
                        ? 'Save changes'
                        : 'Add class'
                  }
                  onPress={() =>
                    formStep < 2 ? advanceForm() : handleSave()
                  }
                  className="flex-1"
                  icon={formStep < 2 ? 'next' : editingId ? 'check' : 'plus'}
                />
              </View>
              {formStep === 2 ? (
                <TouchableOpacity
                  onPress={() => handleSave(true)}
                  accessibilityRole="button"
                  className="items-center py-3 mt-1"
                >
                  <Text className="text-xs text-zinc-500 dark:text-zinc-400">
                    Skip options and use defaults
                  </Text>
                </TouchableOpacity>
              ) : null}
            </ScrollView>
          </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Edit Off Days Calendar Modal */}
      <Modal
        visible={showDaysOffModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDaysOffModal(false)}
      >
        <Pressable
          onPress={() => setShowDaysOffModal(false)}
          className="flex-1 bg-black/40 justify-start pt-12 px-4"
        >
          <Pressable
            onPress={() => {}}
            className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-5 max-h-[88%]"
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                Edit off days
              </Text>
              <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 mb-4">
                Tap dates to toggle holidays, or add a weekly day off.
              </Text>

              <View className="flex-row gap-2 mb-4">
                {(['date', 'weekday'] as const).map(kind => {
                  const selected = dayOffKind === kind;
                  return (
                    <TouchableOpacity
                      key={kind}
                      onPress={() => setDayOffKind(kind)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      className={`flex-1 py-2.5 rounded-md border items-center ${
                        selected
                          ? 'bg-zinc-900 dark:bg-zinc-50 border-zinc-900 dark:border-zinc-50'
                          : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      <Text
                        className={`text-xs font-medium ${
                          selected
                            ? 'text-zinc-50 dark:text-zinc-900'
                            : 'text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {kind === 'date' ? 'Calendar dates' : 'Every week'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {dayOffKind === 'date' ? (
                <View className="mb-4">
                  <View className="flex-row justify-between items-center mb-3">
                    <TouchableOpacity
                      onPress={() => shiftCalendarMonth(-1)}
                      accessibilityRole="button"
                      accessibilityLabel="Previous month"
                      className="w-8 h-8 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center"
                    >
                      <Icon name="back" size={16} color="#71717a" />
                    </TouchableOpacity>
                    <Text className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      {calendarMonthLabel}
                    </Text>
                    <TouchableOpacity
                      onPress={() => shiftCalendarMonth(1)}
                      accessibilityRole="button"
                      accessibilityLabel="Next month"
                      className="w-8 h-8 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center"
                    >
                      <Icon name="next" size={16} color="#71717a" />
                    </TouchableOpacity>
                  </View>

                  <View className="flex-row mb-2">
                    {WEEKDAY_HEADERS.map(dayName => (
                      <View key={dayName} className="flex-1 items-center">
                        <Text className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
                          {dayName}
                        </Text>
                      </View>
                    ))}
                  </View>

                  <View className="flex-row flex-wrap">
                    {calendarCells.map((day, idx) => {
                      if (day === null) {
                        return (
                          <View
                            key={`empty-${idx}`}
                            className="w-[14.28%] h-10"
                          />
                        );
                      }
                      const cellISO = formatDateISO(
                        new Date(calendarYear, calendarMonth, day),
                      );
                      const isSelected = draftOffDates.has(cellISO);
                      return (
                        <TouchableOpacity
                          key={cellISO}
                          onPress={() => toggleDraftOffDate(cellISO)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected }}
                          className={`w-[14.28%] h-10 items-center justify-center rounded-md ${
                            isSelected
                              ? 'bg-zinc-900 dark:bg-zinc-50'
                              : ''
                          }`}
                        >
                          <Text
                            className={`text-sm ${
                              isSelected
                                ? 'text-zinc-50 dark:text-zinc-900 font-semibold'
                                : 'text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            {day}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text className="text-xs text-zinc-400 dark:text-zinc-500 mt-3">
                    {draftOffDates.size} date
                    {draftOffDates.size === 1 ? '' : 's'} selected
                  </Text>
                </View>
              ) : (
                <DropdownPicker
                  label="Weekday"
                  selectedValue={dayOffWeekday}
                  onValueChange={setDayOffWeekday}
                  items={DAY_ITEMS}
                />
              )}

              <Input
                label="Reason · optional"
                value={dayOffLabel}
                onChangeText={setDayOffLabel}
                placeholder="e.g. Spring break"
              />

              <View className="flex-row gap-2">
                <Button
                  title="Cancel"
                  variant="secondary"
                  onPress={() => setShowDaysOffModal(false)}
                  className="flex-1"
                />
                <Button
                  title={
                    dayOffKind === 'date' ? 'Save off days' : 'Add weekly off'
                  }
                  onPress={
                    dayOffKind === 'date'
                      ? handleSaveCalendarDaysOff
                      : handleAddWeeklyDayOff
                  }
                  className="flex-1"
                  icon="check"
                />
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingTop: 16,
    paddingBottom: 210, // extra room for stacked Add schema + Add class FABs + nav bar
  },
  modalOuter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalKav: {
    width: '100%',
  },
  modalSheet: {
    width: '100%',
    maxHeight: '85%',
  },
  schemaTextInput: {
    minHeight: 160,
    maxHeight: 260,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
});

export default ScheduleScreen;
