import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useColorScheme } from 'nativewind';

import { AppNavigationProp } from '../navigation/AppNavigator';
import { AppearanceMode, clearAllData, getSettings, saveSettings } from '../services/storage';
import { ensureActiveSemester } from '../services/attendanceService';
import { requestClassNotificationPermission, syncClassNotifications } from '../services/notificationService';
import Header from '../components/Header';
import Input from '../components/Input';
import Button from '../components/Button';
import Icon, { IconName } from '../components/Icon';
import AnimatedEntry from '../components/AnimatedEntry';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/Card';

const THRESHOLD_PRESETS = [70, 75, 80, 85];
const DURATION_PRESETS = [30, 45, 60, 75, 90, 120];
const APPEARANCE_OPTIONS: { value: AppearanceMode; title: string; icon: IconName }[] = [
  { value: 'light', title: 'Light', icon: 'sun' },
  { value: 'dark', title: 'Dark', icon: 'moon' },
  { value: 'system', title: 'System', icon: 'device' },
];

const SettingsScreen: React.FC = () => {
  const navigation = useNavigation<AppNavigationProp<'Settings'>>();
  const { colorScheme, setColorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [thresholdText, setThresholdText] = useState('75');
  const [appearanceMode, setAppearanceMode] = useState<AppearanceMode>('system');
  const [currentSemesterId, setCurrentSemesterId] = useState('');
  const [classDurationMinutes, setClassDurationMinutes] = useState(60);
  const [customDurationText, setCustomDurationText] = useState('');
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const loadSettings = useCallback(() => {
    const settings = getSettings();
    setThresholdText(String(settings.attendanceThreshold));
    setAppearanceMode(settings.appearanceMode ?? 'system');
    setCurrentSemesterId(settings.currentSemesterId);
    setClassDurationMinutes(settings.classDurationMinutes ?? 60);
    setCustomDurationText('');
    setError('');
    setSavedNotice('');
  }, []);

  useFocusEffect(useCallback(() => { loadSettings(); }, [loadSettings]));

  const handleSave = () => {
    const parsed = Number(thresholdText.trim());
    if (Number.isNaN(parsed) || parsed < 1 || parsed > 100) {
      setError('Enter a threshold percentage between 1 and 100.');
      setSavedNotice('');
      return;
    }
    const rounded = Math.round(parsed);
    saveSettings({ ...getSettings(), attendanceThreshold: rounded, currentSemesterId, appearanceMode, classDurationMinutes });
    syncClassNotifications().catch(syncError =>
      Alert.alert('Could not refresh reminders', syncError instanceof Error ? syncError.message : 'Please try again.'),
    );
    setThresholdText(String(rounded));
    setError('');
    setSavedNotice(`Settings saved. Target: ${rounded}%. New classes: ${classDurationMinutes} min.`);
  };

  const handleAppearanceChange = (mode: AppearanceMode) => {
    setAppearanceMode(mode);
    setColorScheme(mode);
    saveSettings({ ...getSettings(), appearanceMode: mode });
  };

  const handleEnableNotifications = async () => {
    try {
      const granted = await requestClassNotificationPermission();
      if (!granted) {
        Alert.alert('Notifications are off', 'Allow notifications in your device settings to receive class reminders.');
        return;
      }
      await syncClassNotifications();
      Alert.alert('Notifications enabled', 'Class reminders and after-class check-ins are ready.');
    } catch (notificationError) {
      Alert.alert('Could not enable reminders', notificationError instanceof Error ? notificationError.message : 'Please try again.');
    }
  };

  const handleResetAll = () => {
    Alert.alert(
      'Reset All Data',
      'This will erase all semesters, schedules, attendance records, and settings. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Erase Everything',
          style: 'destructive',
          onPress: () => {
            clearAllData();
            const fresh = ensureActiveSemester();
            syncClassNotifications().catch(notificationError =>
              Alert.alert('Could not clear reminders', notificationError instanceof Error ? notificationError.message : 'Please try again.'),
            );
            setColorScheme('system');
            setAppearanceMode('system');
            setThresholdText('75');
            setClassDurationMinutes(60);
            setCurrentSemesterId(fresh.id);
            setSavedNotice('All data cleared. Started a fresh semester.');
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-zinc-50 dark:bg-zinc-950" edges={['top', 'bottom']}>
      <Header title="Settings" subtitle="Attendance targets and app data" />

      <ScrollView className="flex-1 px-4" contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <AnimatedEntry>
          {/* ── Notifications ── */}
          <Card className="mb-3">
            <CardHeader>
              <CardTitle>Class notifications</CardTitle>
              <CardDescription className="mt-0.5">Reminders are stored and delivered on this phone.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button title="Enable class notifications" variant="outline" icon="clock" onPress={handleEnableNotifications} />
            </CardContent>
          </Card>

          {/* ── Class defaults ── */}
          <Card className="mb-3">
            <CardHeader>
              <CardTitle>Class defaults</CardTitle>
              <CardDescription className="mt-0.5">New classes use this duration unless you change it.</CardDescription>
            </CardHeader>
            <CardContent>
              <View className="flex-row flex-wrap gap-2 mb-3">
                {DURATION_PRESETS.map(duration => {
                  const selected = classDurationMinutes === duration;
                  return (
                    <TouchableOpacity
                      key={duration}
                      onPress={() => { setClassDurationMinutes(duration); setCustomDurationText(''); }}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      className={`px-3 py-2 rounded-md border ${
                        selected
                          ? 'bg-zinc-900 dark:bg-zinc-50 border-zinc-900 dark:border-zinc-50'
                          : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      <Text className={`text-xs font-medium ${
                        selected ? 'text-zinc-50 dark:text-zinc-900' : 'text-zinc-600 dark:text-zinc-400'
                      }`}>
                        {duration} min
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Input
                label="Custom duration (min)"
                value={customDurationText}
                onChangeText={text => {
                  const digits = text.replace(/\D/g, '');
                  setCustomDurationText(digits);
                  const val = Number(digits);
                  if (digits.length > 0 && val >= 1 && val <= 600) {
                    setClassDurationMinutes(val);
                  }
                }}
                keyboardType="numeric"
                placeholder="e.g. 50"
              />
            </CardContent>
          </Card>

          {/* ── Appearance ── */}
          <Card className="mb-3">
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription className="mt-0.5">System follows your device setting.</CardDescription>
            </CardHeader>
            <CardContent>
              <View className="flex-row gap-2">
                {APPEARANCE_OPTIONS.map(option => {
                  const selected = appearanceMode === option.value;
                  return (
                    <TouchableOpacity
                      key={option.value}
                      onPress={() => handleAppearanceChange(option.value)}
                      accessibilityRole="button"
                      accessibilityLabel={`${option.title} appearance`}
                      accessibilityState={{ selected }}
                      className={`flex-1 items-center py-2.5 rounded-md border ${
                        selected
                          ? 'bg-zinc-900 dark:bg-zinc-50 border-zinc-900 dark:border-zinc-50'
                          : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      <Icon
                        name={option.icon}
                        size={16}
                        color={selected ? (isDark ? '#18181b' : '#fafafa') : '#71717a'}
                      />
                      <Text className={`text-xs font-medium mt-1 ${
                        selected ? 'text-zinc-50 dark:text-zinc-900' : 'text-zinc-600 dark:text-zinc-400'
                      }`}>
                        {option.title}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </CardContent>
          </Card>

          {/* ── Attendance threshold ── */}
          <Card className="mb-5">
            <CardHeader>
              <CardTitle>Attendance threshold</CardTitle>
              <CardDescription className="mt-0.5">Courses below this percentage are highlighted.</CardDescription>
            </CardHeader>
            <CardContent>
              <Input
                label="Minimum attendance (%)"
                value={thresholdText}
                onChangeText={text => { setThresholdText(text); if (error) setError(''); if (savedNotice) setSavedNotice(''); }}
                keyboardType="numeric"
                placeholder="75"
                error={error}
              />
              <View className="flex-row gap-2 mb-4">
                {THRESHOLD_PRESETS.map(preset => {
                  const selected = Number(thresholdText) === preset;
                  return (
                    <TouchableOpacity
                      key={preset}
                      onPress={() => { setThresholdText(String(preset)); setError(''); setSavedNotice(''); }}
                      className={`flex-1 py-2 rounded-md border items-center ${
                        selected
                          ? 'bg-zinc-900 dark:bg-zinc-50 border-zinc-900 dark:border-zinc-50'
                          : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      <Text className={`text-xs font-medium ${
                        selected ? 'text-zinc-50 dark:text-zinc-900' : 'text-zinc-600 dark:text-zinc-400'
                      }`}>
                        {preset}%
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {savedNotice ? (
                <View className="p-3 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 mb-4">
                  <Text className="text-xs text-zinc-600 dark:text-zinc-400">{savedNotice}</Text>
                </View>
              ) : null}
              <Button title="Save settings" onPress={handleSave} icon="check" />
            </CardContent>
          </Card>
        </AnimatedEntry>

        {/* ── Quick tour ── */}
        <Card className="mb-3">
          <CardHeader>
            <CardTitle>Quick tour</CardTitle>
            <CardDescription className="mt-0.5">Revisit the short guide to schedules, check-ins, and statistics.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              title="Replay tutorial"
              variant="outline"
              icon="routine"
              onPress={() => { saveSettings({ ...getSettings(), tutorialCompleted: false }); navigation.navigate('Home'); }}
            />
          </CardContent>
        </Card>

        {/* ── Danger zone ── */}
        <Card className="border-red-200 dark:border-red-900">
          <CardHeader>
            <CardTitle className="text-red-600 dark:text-red-400">Danger zone</CardTitle>
            <CardDescription className="mt-0.5">Clear all locally stored schedules, records, and archived semesters.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button title="Erase all app data" variant="danger" onPress={handleResetAll} icon="trash" />
          </CardContent>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  scrollContent: { paddingTop: 16, paddingBottom: 100 },
});

export default SettingsScreen;
