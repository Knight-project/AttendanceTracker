import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { AppNavigationProp } from '../navigation/AppNavigator';
import {
  AttendanceRecord,
  ClassSchedule,
  DailyOverride,
  getAttendanceRecords,
  getDailyOverrides,
  getSettings,
  getWeeklySchedule,
} from '../services/storage';
import {
  calculateClassesToTarget,
  calculateOverallStats,
  formatDateISO,
  formatTimeRange,
  getMissedClasses,
  MissedClassEntry,
} from '../services/attendanceService';
import Header from '../components/Header';
import AnimatedEntry from '../components/AnimatedEntry';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/Card';
import { Separator } from '../components/Separator';
import EmptyState from '../components/EmptyState';
import {
  CourseDistributionChart,
  WeekdayDistributionChart,
} from '../components/StatsCharts';

function recoveryLabel(attended: number, missed: number, threshold: number): string {
  if (attended + missed === 0) return 'No attendance marks yet.';
  const classes = calculateClassesToTarget(attended, missed, threshold);
  if (classes === null) return 'Target cannot be reached while past misses remain counted.';
  if (classes === 0) return 'At or above your attendance target.';
  return `Attend the next ${classes} class${classes === 1 ? '' : 'es'} to reach ${threshold}%.`;
}

const StatisticsScreen: React.FC = () => {
  const navigation = useNavigation<AppNavigationProp<'Statistics'>>();
  const [schedules, setSchedules] = useState<ClassSchedule[]>([]);
  const [overrides, setOverrides] = useState<DailyOverride[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [missedClasses, setMissedClasses] = useState<MissedClassEntry[]>([]);
  const [threshold, setThreshold] = useState(75);

  const refresh = useCallback(() => {
    const nextSchedules = getWeeklySchedule();
    const nextOverrides = getDailyOverrides();
    const nextRecords = getAttendanceRecords();
    setSchedules(nextSchedules);
    setOverrides(nextOverrides);
    setRecords(nextRecords);
    setMissedClasses(getMissedClasses(nextSchedules, nextRecords, nextOverrides));
    setThreshold(getSettings().attendanceThreshold);
  }, []);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const overall = useMemo(
    () => calculateOverallStats(schedules, records, threshold, overrides),
    [schedules, records, threshold, overrides],
  );

  const missedByDate = useMemo(() => {
    const today = formatDateISO(new Date());
    return missedClasses.filter(item => item.date <= today);
  }, [missedClasses]);

  return (
    <SafeAreaView className="flex-1 bg-zinc-50 dark:bg-zinc-950" edges={['top', 'bottom']}>
      <Header title="Statistics" subtitle="Your progress and missed classes" />

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Overall hero card ── */}
        <AnimatedEntry>
          <Card className="mb-4">
            <CardHeader>
              <CardDescription>Overall attendance</CardDescription>
              <View className="flex-row items-baseline gap-2 mt-1">
                <CardTitle className="text-5xl font-extrabold tabular-nums">
                  {overall.percentage === null ? '—' : `${overall.percentage}%`}
                </CardTitle>
                <Text className="text-base font-medium text-zinc-500 dark:text-zinc-400">
                  / {threshold}%
                </Text>
              </View>
              <Text className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                {overall.attendedCount} attended · {overall.missedCount} missed
              </Text>
            </CardHeader>
            <CardContent>
              {/* Progress bar */}
              <View className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden mb-3">
                <View
                  className="h-full rounded-full bg-zinc-900 dark:bg-zinc-100"
                  style={{ width: `${Math.min(overall.percentage ?? 0, 100)}%` }}
                />
              </View>
              {/* Recovery hint */}
              <View className="p-3 rounded-md bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                <Text className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  {recoveryLabel(overall.attendedCount, overall.missedCount, threshold)}
                </Text>
              </View>
            </CardContent>
          </Card>
        </AnimatedEntry>

        {/* ── Charts ── */}
        <AnimatedEntry delay={60}>
          <CourseDistributionChart courses={overall.byCourse} threshold={threshold} />
          <WeekdayDistributionChart records={records} schedules={schedules} />
        </AnimatedEntry>

        {/* ── Missed classes ── */}
        <View className="mb-4">
          <Text className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 mb-0.5">
            Missed classes
          </Text>
          <Text className="text-xs text-zinc-500 dark:text-zinc-400 mb-3">
            Cancelled days excluded.
          </Text>
          {missedByDate.length === 0 ? (
            <Card>
              <EmptyState message="No missed classes recorded." minHeight={100} />
            </Card>
          ) : (
            <Card>
              {missedByDate.map((item, idx) => (
                <View key={item.id}>
                  {idx > 0 && <Separator />}
                  <View className="flex-row items-center px-5 py-4">
                    <View className="flex-1 mr-3">
                      <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50" numberOfLines={1}>
                        {item.courseName}
                      </Text>
                      <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, {
                          weekday: 'short', month: 'short', day: 'numeric',
                        })}
                        {item.teacherName ? ` · ${item.teacherName}` : ''}
                      </Text>
                    </View>
                    <Text className="text-xs text-zinc-500 dark:text-zinc-400">
                      {formatTimeRange(item.time, item.durationMinutes)}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 100 },
});

export default StatisticsScreen;
