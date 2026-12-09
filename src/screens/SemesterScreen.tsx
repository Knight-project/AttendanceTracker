import React, { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { AppNavigationProp } from '../navigation/AppNavigator';
import {
  SemesterData,
  deleteSemesterData,
  getAllSemesters,
  getAttendanceRecords,
  getSettings,
  getWeeklySchedule,
} from '../services/storage';
import {
  buildSemesterExportReport,
  calculateOverallStats,
  closeAndStartNewSemester,
  ensureActiveSemester,
  syncActiveSemesterSnapshot,
  updateActiveSemesterMeta,
} from '../services/attendanceService';
import { syncClassNotifications } from '../services/notificationService';
import Header from '../components/Header';
import Input from '../components/Input';
import DatePicker from '../components/DatePicker';
import Button from '../components/Button';
import AnimatedEntry from '../components/AnimatedEntry';
import Icon from '../components/Icon';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/Card';
import { Separator } from '../components/Separator';
import EmptyState from '../components/EmptyState';

const SemesterScreen: React.FC = () => {
  const navigation = useNavigation<AppNavigationProp<'Semester'>>();
  const [activeSemester, setActiveSemester] = useState<SemesterData | null>(null);
  const [archivedSemesters, setArchivedSemesters] = useState<SemesterData[]>([]);
  const [threshold, setThreshold] = useState(75);
  const [nameInput, setNameInput] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(() => {
    const current = syncActiveSemesterSnapshot();
    const settings = getSettings();
    const all = getAllSemesters();
    setActiveSemester(current);
    setArchivedSemesters(all.filter(s => s.id !== current.id));
    setThreshold(settings.attendanceThreshold);
    setNameInput(current.name);
    setStartDate(current.startDate);
    setEndDate(current.endDate);
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const overallStats = useMemo(() => {
    const schedules = activeSemester?.classSchedules ?? getWeeklySchedule();
    const records   = activeSemester?.attendanceRecords ?? getAttendanceRecords();
    return calculateOverallStats(schedules, records, threshold, activeSemester?.dailyOverrides ?? []);
  }, [activeSemester, threshold]);

  const handleSaveMeta = () => {
    const updated = updateActiveSemesterMeta(nameInput, startDate, endDate);
    setActiveSemester(updated);
    setNameInput(updated.name);
    setNotice('Semester details updated.');
  };

  const handleExport = async (semester: SemesterData) => {
    const report = buildSemesterExportReport(semester, threshold);
    try {
      await Share.share({ title: `${semester.name} Attendance Report`, message: report });
    } catch {
      Alert.alert('Export Failed', 'Unable to open the share sheet.');
    }
  };

  const handleCloseSemester = () => {
    if (!activeSemester) return;
    Alert.alert(
      'Close Semester',
      `Archive "${activeSemester.name}" and start a fresh semester? Your records will be saved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close & Start Fresh',
          style: 'destructive',
          onPress: () => {
            const { archived } = closeAndStartNewSemester();
            syncClassNotifications().catch(error =>
              Alert.alert('Could not clear old reminders', error instanceof Error ? error.message : 'Please try again.'),
            );
            loadData();
            setNotice(`Archived "${archived.name}" and initialized a fresh semester.`);
          },
        },
      ],
    );
  };

  const handleDeleteArchive = (semester: SemesterData) => {
    Alert.alert(
      'Delete Archived Semester',
      `Permanently remove "${semester.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteSemesterData(semester.id);
            ensureActiveSemester();
            loadData();
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-zinc-50 dark:bg-zinc-950" edges={['top', 'bottom']}>
      <Header
        title="Semester"
        subtitle={activeSemester?.name ?? 'Current Term'}
      />

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Notice banner */}
        {notice ? (
          <View className="p-3 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 mb-4">
            <Text className="text-xs text-zinc-600 dark:text-zinc-400">{notice}</Text>
          </View>
        ) : null}

        {/* ── Active semester details ── */}
        <AnimatedEntry>
          <Card className="mb-4">
            <CardHeader>
              <View className="flex-row items-center justify-between">
                <View className="flex-1 mr-3">
                  <CardTitle>Active Semester</CardTitle>
                  <CardDescription className="mt-0.5">Edit dates and name for this term.</CardDescription>
                </View>
                <View className="w-10 h-10 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center">
                  <Icon name="semester" size={18} color="#71717a" />
                </View>
              </View>
            </CardHeader>
            <CardContent>
              <Input label="Semester name" value={nameInput} onChangeText={setNameInput} placeholder="e.g. Fall 2026" />
              {startDate ? <DatePicker label="Start date" value={startDate} onChange={setStartDate} /> : null}
              {endDate ? <DatePicker label="End date" value={endDate} onChange={setEndDate} /> : null}
              <Button title="Save semester info" onPress={handleSaveMeta} icon="check" />
            </CardContent>
          </Card>

          {/* ── Course summary ── */}
          <Card className="mb-4">
            <CardHeader>
              <CardTitle>Course summary</CardTitle>
              <CardDescription className="mt-0.5">
                Overall:{' '}
                {overallStats.percentage !== null ? `${overallStats.percentage}%` : 'No records'}{' '}
                ({overallStats.attendedCount}/{overallStats.markedCount} classes)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {overallStats.byCourse.length === 0 ? (
                <Text className="text-sm text-zinc-500 dark:text-zinc-400 mb-3">No courses added yet.</Text>
              ) : (
                overallStats.byCourse.map((course, idx) => {
                  const isBelow = course.status === 'below-threshold';
                  return (
                    <View key={course.courseName}>
                      {idx > 0 && <Separator className="mb-3" />}
                      <View className="mb-3">
                        <View className="flex-row justify-between items-center mb-1">
                          <View className="flex-1 mr-2">
                            <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                              {course.courseName}
                            </Text>
                            <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                              {course.attendedCount}/{course.markedCount} attended
                            </Text>
                          </View>
                          <Text className={`text-sm font-semibold tabular-nums ${
                            isBelow ? 'text-red-500 dark:text-red-400' : 'text-zinc-700 dark:text-zinc-300'
                          }`}>
                            {course.percentage !== null ? `${course.percentage}%` : '—'}
                          </Text>
                        </View>
                        <View className="h-1 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                          <View
                            className={isBelow ? 'h-full bg-red-400 rounded-full' : 'h-full bg-zinc-400 dark:bg-zinc-500 rounded-full'}
                            style={{ width: `${Math.min(course.percentage ?? 0, 100)}%` }}
                          />
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </CardContent>
            <CardFooter className="gap-2">
              {activeSemester ? (
                <Button title="Export report" variant="outline" onPress={() => handleExport(activeSemester)} className="flex-1" icon="share" />
              ) : null}
              <Button title="Close semester" variant="danger" onPress={handleCloseSemester} className="flex-1" icon="close" />
            </CardFooter>
          </Card>
        </AnimatedEntry>

        {/* ── Past semesters ── */}
        <View className="flex-row items-center justify-between mb-3">
          <View>
            <Text className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Past semesters
            </Text>
            <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {archivedSemesters.length} archived
            </Text>
          </View>
          <Icon name="calendar" size={18} color="#71717a" />
        </View>

        {archivedSemesters.length === 0 ? (
          <Card>
            <EmptyState message="No archived semesters yet." />
          </Card>
        ) : (
          archivedSemesters.map(sem => {
            const stats = calculateOverallStats(sem.classSchedules, sem.attendanceRecords, threshold, sem.dailyOverrides);
            return (
              <AnimatedEntry key={sem.id}>
                <Card className="mb-2.5">
                  <View className="flex-row items-center px-4 py-4">
                    <View className="w-10 h-10 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center mr-3">
                      <Icon name="semester" size={18} color="#71717a" />
                    </View>
                    <View className="flex-1 mr-3">
                      <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50">{sem.name}</Text>
                      <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {sem.startDate} → {sem.endDate} · {stats.percentage !== null ? `${stats.percentage}%` : 'N/A'}
                      </Text>
                    </View>
                    <View className="flex-row gap-1">
                      <TouchableOpacity
                        onPress={() => handleExport(sem)}
                        accessibilityRole="button"
                        accessibilityLabel={`Export ${sem.name} report`}
                        className="w-9 h-9 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center"
                      >
                        <Icon name="share" size={15} color="#71717a" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDeleteArchive(sem)}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${sem.name}`}
                        className="w-9 h-9 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center"
                      >
                        <Icon name="trash" size={15} color="#71717a" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
              </AnimatedEntry>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  scrollContent: { paddingTop: 16, paddingBottom: 100 },
});

export default SemesterScreen;
