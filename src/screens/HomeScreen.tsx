import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AppState,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useColorScheme } from 'nativewind';


import { AppNavigationProp } from '../navigation/AppNavigator';
import {
  AttendanceRecord,
  AttendanceStatus,
  ClassSchedule,
  DailyOverride,
  getAttendanceRecords,
  getDailyOverrides,
  getSettings,
  getWeeklySchedule,
  saveSettings,
} from '../services/storage';
import {
  syncClassNotifications,
} from '../services/notificationService';
import {
  addExtraClassForDate,
  calculateOverallStats,
  DailyClassItem,
  ensureActiveSemester,
  formatDateISO,
  formatDisplayDate,
  getTodaySchedule,
  markAttendance,
  shiftDateISO,
  toggleCancelClassForDate,
} from '../services/attendanceService';
import Header from '../components/Header';
import AttendanceCard from '../components/AttendanceCard';
import Button from '../components/Button';
import Input from '../components/Input';
import TimePicker from '../components/TimePicker';
import DatePicker from '../components/DatePicker';
import AnimatedEntry from '../components/AnimatedEntry';
import Icon from '../components/Icon';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/Card';

const HomeScreen: React.FC = () => {
  const { colorScheme } = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const navigation = useNavigation<any>();
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    formatDateISO(new Date()),
  );
  const [schedules, setSchedules] = useState<ClassSchedule[]>([]);
  const [overrides, setOverrides] = useState<DailyOverride[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [threshold, setThreshold] = useState<number>(75);
  const [semesterName, setSemesterName] = useState<string>('Current Semester');

  const [showExtraModal, setShowExtraModal] = useState(false);
  const [extraCourse, setExtraCourse] = useState('');
  const [extraTeacher, setExtraTeacher] = useState('');
  const [extraTime, setExtraTime] = useState('10:00');
  const [extraError, setExtraError] = useState('');
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);

  const refreshData = useCallback(() => {
    const activeSem = ensureActiveSemester();
    const settings = getSettings();
    setSemesterName(activeSem.name);
    setThreshold(settings.attendanceThreshold);
    setShowTutorial(settings.tutorialCompleted !== true);
    setSchedules(getWeeklySchedule());
    setOverrides(getDailyOverrides());
    setRecords(getAttendanceRecords());
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshData();
    }, [refreshData]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refreshData();
      }
    });
    return () => subscription.remove();
  }, [refreshData]);

  const dayClasses = useMemo(
    () =>
      getTodaySchedule(selectedDate, schedules, overrides, records, threshold),
    [selectedDate, schedules, overrides, records, threshold],
  );

  const overallStats = useMemo(
    () => calculateOverallStats(schedules, records, threshold, overrides),
    [schedules, records, threshold, overrides],
  );

  const handleMarkAttendance = (
    classId: string,
    status: AttendanceStatus | null,
  ) => {
    const nextRecords = markAttendance(classId, selectedDate, status);
    setRecords(nextRecords);
  };

  const handleToggleCancel = (classId: string) => {
    const nextOverrides = toggleCancelClassForDate(selectedDate, classId);
    setOverrides(nextOverrides);
    setRecords(getAttendanceRecords());
    syncClassNotifications().catch(error =>
      Alert.alert(
        'Could not update reminders',
        error instanceof Error ? error.message : 'Please try again.',
      ),
    );
  };

  const handleAddExtraClass = () => {
    if (!extraCourse.trim()) {
      setExtraError('Course name is required.');
      return;
    }
    const nextOverrides = addExtraClassForDate(
      selectedDate,
      extraCourse,
      extraTeacher,
      extraTime,
    );
    setOverrides(nextOverrides);
    setExtraCourse('');
    setExtraTeacher('');
    setExtraTime('10:00');
    setExtraError('');
    setShowExtraModal(false);
  };

  const finishTutorial = () => {
    const settings = getSettings();
    saveSettings({ ...settings, tutorialCompleted: true });
    setShowTutorial(false);
    setTutorialStep(0);
  };

  const tutorialContent = [
    {
      title: 'Build your weekly plan',
      body: 'Add your classes once. Set times, durations, and optional reminders for each class.',
      icon: 'routine' as const,
    },
    {
      title: 'Check in as you go',
      body: 'Mark classes attended or missed from your daily list, or use the quick actions in an after-class reminder.',
      icon: 'check' as const,
    },
    {
      title: 'Stay on track',
      body: 'Review your progress in Statistics. Add days off to cancel classes without affecting your attendance.',
      icon: 'semester' as const,
    },
  ];

  const renderClassCard = ({ item }: { item: DailyClassItem }) => (
    <AttendanceCard
      courseName={item.courseName}
      teacherName={item.teacherName}
      time={item.time}
      durationMinutes={item.durationMinutes}
      attendedCount={item.stats.attendedCount}
      markedCount={item.stats.markedCount}
      plannedTotal={item.stats.plannedTotal}
      attendancePercentage={item.stats.percentage}
      health={item.stats.status}
      attendanceStatus={item.attendanceStatus}
      isCancelled={item.isCancelled}
      isExtraClass={item.isExtraClass}
      onMarkAttendance={status => handleMarkAttendance(item.id, status)}
      onToggleCancel={() => handleToggleCancel(item.id)}
    />
  );

  return (
    <SafeAreaView
      className="flex-1 bg-zinc-50 dark:bg-zinc-950"
      edges={['top', 'bottom']}
    >
      <Header
        title="Attendance"
        subtitle={`${semesterName} · Target ${threshold}%`}
        rightAction={
          <TouchableOpacity
            onPress={() => setShowExtraModal(true)}
            className="flex-row items-center px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-50"
          >
            <Icon name="plus" size={13} color={isDarkMode ? '#09090b' : '#fafafa'} />
            <Text className="text-xs font-semibold text-zinc-50 dark:text-zinc-900 ml-1">Extra</Text>
          </TouchableOpacity>
        }
      />

      <View className="px-4 pt-3 pb-2">
        <AnimatedEntry>
          {/* Overall stats card */}
          <Card className="mb-4 bg-zinc-900 dark:bg-zinc-800 border-zinc-800 dark:border-zinc-700 overflow-hidden">
            <CardHeader>
              <View className="flex-row items-start justify-between">
                <View className="flex-1">
                  <Text className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500 dark:text-zinc-500 mb-2">
                    Overall attendance
                  </Text>
                  <Text className="text-5xl font-black tracking-tight text-zinc-50 tabular-nums leading-none">
                    {overallStats.percentage !== null ? `${overallStats.percentage}%` : '—'}
                  </Text>
                  <Text className="text-xs text-zinc-400 mt-2">
                    {overallStats.percentage === null
                      ? 'Mark your first class to see progress'
                      : `${overallStats.attendedCount} attended · ${overallStats.missedCount} missed`}
                  </Text>
                </View>
                <View className="w-9 h-9 rounded-xl bg-zinc-800 items-center justify-center">
                  <Icon name="semester" size={16} color="#71717a" />
                </View>
              </View>
            </CardHeader>
            <CardContent>
              {/* Progress bar */}
              <View className="flex-row items-center gap-2 mb-2">
                <View className="flex-1 h-1 bg-zinc-700 rounded-full overflow-hidden">
                  <View
                    className="h-full rounded-full bg-zinc-200"
                    style={{ width: `${Math.min(overallStats.percentage ?? 0, 100)}%` }}
                  />
                </View>
                <Text className="text-[10px] font-medium text-zinc-500 tabular-nums">
                  {threshold}%
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-[11px] text-zinc-500">
                  {schedules.length} class{schedules.length !== 1 ? 'es' : ''} weekly
                </Text>
                <Text className="text-[11px] text-zinc-500">
                  {overallStats.markedCount} marked total
                </Text>
              </View>
            </CardContent>
          </Card>
        </AnimatedEntry>

        <AnimatedEntry delay={60} className="flex-row items-center gap-2">
          <TouchableOpacity
            onPress={() => setSelectedDate(prev => shiftDateISO(prev, -1))}
            accessibilityRole="button"
            accessibilityLabel="Previous day"
            className="w-9 h-9 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 items-center justify-center"
          >
            <Icon name="back" size={18} color="#71717a" />
          </TouchableOpacity>

          <View className="flex-1 -mb-4">
            <DatePicker value={selectedDate} onChange={setSelectedDate} />
          </View>

          <TouchableOpacity
            onPress={() => setSelectedDate(prev => shiftDateISO(prev, 1))}
            accessibilityRole="button"
            accessibilityLabel="Next day"
            className="w-9 h-9 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 items-center justify-center"
          >
            <Icon name="next" size={18} color="#71717a" />
          </TouchableOpacity>
        </AnimatedEntry>
        <View className="flex-row items-center justify-between mt-1 mb-1 px-0.5">
          <Text className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
            {dayClasses.length} {dayClasses.length === 1 ? 'class' : 'classes'}
          </Text>
          <Text className="text-xs text-zinc-400 dark:text-zinc-500">
            {formatDisplayDate(selectedDate)}
          </Text>
        </View>
      </View>

      <View className="px-4 flex-1">
        {dayClasses.length > 0 ? (
          <FlatList
            data={dayClasses}
            renderItem={renderClassCard}
            keyExtractor={item => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
          />
        ) : (
          <View className="flex-1 items-center justify-center px-6 pb-24">
            <Text className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 text-center">
              No classes for {formatDisplayDate(selectedDate)}
            </Text>
            <Text className="text-sm text-zinc-500 dark:text-zinc-400 text-center mt-1 mb-5">
              {schedules.length === 0
                ? 'Set up your weekly routine to start tracking attendance.'
                : 'Enjoy your day off or add a makeup class using "+ Extra".'}
            </Text>
            {schedules.length === 0 ? (
              <Button
                title="Add Weekly Routine"
                onPress={() => navigation.navigate('Schedule')}
              />
            ) : null}
          </View>
        )}
      </View>

      <Modal
        visible={showTutorial}
        transparent
        animationType="fade"
        onRequestClose={finishTutorial}
      >
        <View className="flex-1 bg-black/40 justify-center px-5">
          <Card className="p-6">
            <View className="w-10 h-10 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center mb-4">
              <Icon name={tutorialContent[tutorialStep].icon} size={20} color="#71717a" />
            </View>
            <CardTitle>
              {tutorialStep === 0 ? 'Welcome to Attendance' : tutorialContent[tutorialStep].title}
            </CardTitle>
            <CardDescription className="mt-2">
              {tutorialContent[tutorialStep].body}
            </CardDescription>
            <View className="flex-row items-center justify-between mt-6">
              <TouchableOpacity onPress={finishTutorial} accessibilityRole="button" className="py-2 pr-4">
                <Text className="text-sm text-zinc-500 dark:text-zinc-400">Skip</Text>
              </TouchableOpacity>
              <Button
                title={tutorialStep === tutorialContent.length - 1 ? 'Get started' : 'Continue'}
                onPress={() => {
                  if (tutorialStep === tutorialContent.length - 1) {
                    finishTutorial();
                  } else {
                    setTutorialStep(step => step + 1);
                  }
                }}
                icon={tutorialStep === tutorialContent.length - 1 ? 'check' : 'next'}
              />
            </View>
          </Card>
        </View>
      </Modal>

      {/* Add Extra Class Modal */}
      <Modal
        visible={showExtraModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowExtraModal(false)}
      >
        <Pressable
          onPress={() => setShowExtraModal(false)}
          className="flex-1 bg-black/40 justify-start pt-12 px-5"
        >
          <Pressable
            onPress={() => {}}
            className="px-5"
          >
            <Card className="p-5">
              <Text className="text-base font-semibold text-zinc-900 dark:text-zinc-50 mb-0.5">
                Add Extra / Makeup Class
              </Text>
              <Text className="text-sm text-zinc-500 dark:text-zinc-400 mb-4">
                For {formatDisplayDate(selectedDate)}
              </Text>
              <Input
                label="Course Name"
                value={extraCourse}
                onChangeText={text => { setExtraCourse(text); if (extraError) setExtraError(''); }}
                placeholder="e.g. Physics Lab"
                error={extraError}
              />
              <Input
                label="Teacher Name (Optional)"
                value={extraTeacher}
                onChangeText={setExtraTeacher}
                placeholder="e.g. Dr. Patel"
              />
              <TimePicker label="Class Time" value={extraTime} onChange={setExtraTime} />
              <View className="flex-row gap-3 mt-2">
                <Button title="Cancel" variant="secondary" onPress={() => setShowExtraModal(false)} className="flex-1" />
                <Button title="Add Class" onPress={handleAddExtraClass} className="flex-1" />
              </View>
            </Card>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  listContent: {
    paddingTop: 4,
    paddingBottom: 100,
  },
});

export default HomeScreen;
