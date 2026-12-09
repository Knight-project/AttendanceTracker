import React, { useMemo, useState } from 'react';
import {
  GestureResponderEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useColorScheme } from 'nativewind';
import { formatTimeDisplay } from '../services/attendanceService';
import { Colors } from '../styles/colors';
import Icon from './Icon';

interface TimePickerProps {
  label?: string;
  value: string;
  onChange: (time24: string) => void;
}

type DialMode = 'hour' | 'minute';

const DIAL_SIZE = 220;
const DIAL_CENTER = DIAL_SIZE / 2;
const DIAL_RADIUS = 80;
const QUICK_PRESETS = [
  '08:00', '09:00', '10:00', '11:00', '13:00', '14:00', '15:00',
];

function parseTime(value: string): { hour: number; minute: number } {
  const [hour, minute] = value.split(':').map(Number);
  return {
    hour: Number.isInteger(hour) && hour >= 0 && hour < 24 ? hour : 9,
    minute: Number.isInteger(minute) && minute >= 0 && minute < 60 ? minute : 0,
  };
}

function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function dialPoint(
  index: number,
  total: number,
): { left: number; top: number } {
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
  return {
    left: DIAL_CENTER + Math.cos(angle) * DIAL_RADIUS - 16,
    top: DIAL_CENTER + Math.sin(angle) * DIAL_RADIUS - 16,
  };
}

const DIAL_POINTS = Array.from({ length: 12 }, (_, index) =>
  dialPoint(index, 12),
);

const styles = StyleSheet.create({
  dial: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    borderRadius: DIAL_SIZE / 2,
    borderWidth: 1,
  },
  dialLight: {
    backgroundColor: '#fafafa',
    borderColor: '#e4e4e7',
  },
  dialDark: {
    backgroundColor: '#18181b',
    borderColor: '#27272a',
  },
  dialInnerRing: {
    position: 'absolute',
    width: DIAL_SIZE - 52,
    height: DIAL_SIZE - 52,
    borderRadius: (DIAL_SIZE - 52) / 2,
    left: 26,
    top: 26,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  dialInnerRingLight: { borderColor: '#e4e4e7' },
  dialInnerRingDark: { borderColor: '#27272a' },
  dialLabel: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedLabel: { backgroundColor: '#18181b' },
  selectedLabelDark: { backgroundColor: '#fafafa' },
  labelLight: { color: '#3f3f46' },
  labelDark: { color: '#a1a1aa' },
  selectedLabelText: { color: '#fafafa', fontWeight: '700' },
  selectedLabelTextDark: { color: '#18181b', fontWeight: '700' },
  hourLabelText: { fontSize: 13 },
  minuteLabelText: { fontSize: 11 },
  regularLabelText: { fontWeight: '500' },
  handPivot: {
    position: 'absolute',
    width: 0,
    height: 0,
    left: DIAL_CENTER,
    top: DIAL_CENTER,
  },
  hourHand: {
    position: 'absolute',
    width: 2,
    height: 54,
    left: -1,
    bottom: 0,
    borderRadius: 1,
    backgroundColor: '#18181b',
  },
  hourHandDark: { backgroundColor: '#fafafa' },
  minuteHand: {
    position: 'absolute',
    width: 1.5,
    height: 72,
    left: -0.75,
    bottom: 0,
    borderRadius: 1,
    backgroundColor: '#18181b',
  },
  minuteHandDark: { backgroundColor: '#fafafa' },
  dialCenterOuter: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    left: DIAL_CENTER - 5,
    top: DIAL_CENTER - 5,
    backgroundColor: '#18181b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialCenterOuterDark: { backgroundColor: '#fafafa' },
  dialCenterInner: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#fafafa',
  },
  dialCenterInnerDark: { backgroundColor: '#18181b' },
});

const TimePicker: React.FC<TimePickerProps> = ({ label, value, onChange }) => {
  const { colorScheme } = useColorScheme();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<DialMode>('hour');
  const parsed = useMemo(() => parseTime(value), [value]);
  const [draftHour, setDraftHour] = useState(parsed.hour);
  const [draftMinute, setDraftMinute] = useState(parsed.minute);
  const [hourText, setHourText] = useState(
    String(parsed.hour).padStart(2, '0'),
  );
  const [minuteText, setMinuteText] = useState(
    String(parsed.minute).padStart(2, '0'),
  );
  const hour12 = draftHour % 12 || 12;
  const isPM = draftHour >= 12;
  const isDark = colorScheme === 'dark';

  const openModal = () => {
    setDraftHour(parsed.hour);
    setDraftMinute(parsed.minute);
    setHourText(String(parsed.hour).padStart(2, '0'));
    setMinuteText(String(parsed.minute).padStart(2, '0'));
    setMode('hour');
    setOpen(true);
  };

  const applyDraft = (hour: number, minute: number) => {
    setDraftHour(hour);
    setDraftMinute(minute);
    setHourText(String(hour).padStart(2, '0'));
    setMinuteText(String(minute).padStart(2, '0'));
  };

  const setFromDial = (event: GestureResponderEvent) => {
    const x = event.nativeEvent.locationX - DIAL_CENTER;
    const y = event.nativeEvent.locationY - DIAL_CENTER;
    const angle =
      (Math.atan2(y, x) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
    const index = Math.round((angle / (Math.PI * 2)) * 12) % 12;
    if (mode === 'hour') {
      const selectedHour = index === 0 ? 12 : index;
      const hour = (selectedHour % 12) + (draftHour >= 12 ? 12 : 0);
      setDraftHour(hour);
      setHourText(String(hour).padStart(2, '0'));
      setMode('minute');
    } else {
      const minute = index * 5;
      setDraftMinute(minute);
      setMinuteText(String(minute).padStart(2, '0'));
    }
  };

  const updateHourText = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 2);
    setHourText(digits);
    const parsedHour = Number(digits);
    if (digits.length > 0 && parsedHour < 24) {
      setDraftHour(parsedHour);
    }
  };

  const updateMinuteText = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 2);
    setMinuteText(digits);
    const parsedMinute = Number(digits);
    if (digits.length > 0 && parsedMinute < 60) {
      setDraftMinute(parsedMinute);
    }
  };

  const setMeridiem = (pm: boolean) => {
    const base12 = draftHour % 12;
    const nextHour = pm ? base12 + 12 : base12;
    setDraftHour(nextHour);
    setHourText(String(nextHour).padStart(2, '0'));
  };

  const canConfirm =
    hourText.length > 0 &&
    minuteText.length > 0 &&
    Number(hourText) < 24 &&
    Number(minuteText) < 60;

  const confirm = () => {
    if (!canConfirm) {
      return;
    }
    onChange(formatTime(Number(hourText), Number(minuteText)));
    setOpen(false);
  };

  const activeHandAngle =
    mode === 'hour'
      ? ((hour12 + draftMinute / 60) / 12) * 360
      : (draftMinute / 60) * 360;
  const activeHandRotation: ViewStyle = {
    transform: [{ rotate: `${activeHandAngle}deg` }],
  };

  return (
    <View className="mb-4">
      {label ? (
        <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50 mb-1.5">
          {label}
        </Text>
      ) : null}
      <TouchableOpacity
        onPress={openModal}
        accessibilityRole="button"
        accessibilityLabel={`${label ?? 'Time'}: ${formatTimeDisplay(value)}`}
        className="border border-zinc-200 dark:border-zinc-800 rounded-md px-3 py-2.5 bg-white dark:bg-zinc-950 flex-row justify-between items-center"
      >
        <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
          {formatTimeDisplay(value)}
        </Text>
        <Icon name="clock" size={15} color="#71717a" />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          onPress={() => setOpen(false)}
          className="flex-1 bg-black/40 justify-start pt-12 px-5"
        >
          <Pressable
            onPress={() => {}}
            className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-5 items-center"
          >
            {/* Header row */}
            <View className="w-full flex-row items-center justify-between mb-4">
              <View>
                <Text className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  Select time
                </Text>
                <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {formatTimeDisplay(formatTime(draftHour, draftMinute))}
                </Text>
              </View>
              {/* AM/PM toggle */}
              <View className="flex-row rounded-md bg-zinc-100 dark:bg-zinc-800 p-0.5">
                <TouchableOpacity
                  onPress={() => setMeridiem(false)}
                  accessibilityRole="button"
                  accessibilityLabel="AM"
                  className={`px-3 py-1.5 rounded-sm ${
                    !isPM ? 'bg-zinc-900 dark:bg-zinc-50' : ''
                  }`}
                >
                  <Text
                    className={`text-xs font-medium ${
                      !isPM
                        ? 'text-zinc-50 dark:text-zinc-900'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    AM
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setMeridiem(true)}
                  accessibilityRole="button"
                  accessibilityLabel="PM"
                  className={`px-3 py-1.5 rounded-sm ${
                    isPM ? 'bg-zinc-900 dark:bg-zinc-50' : ''
                  }`}
                >
                  <Text
                    className={`text-xs font-medium ${
                      isPM
                        ? 'text-zinc-50 dark:text-zinc-900'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    PM
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* HH : MM inputs */}
            <View className="w-full flex-row items-center justify-center bg-zinc-50 dark:bg-zinc-950 rounded-md border border-zinc-200 dark:border-zinc-800 py-3 px-4 mb-3">
              <TouchableOpacity
                onPress={() => setMode('hour')}
                className={`px-3 py-1.5 rounded-md ${
                  mode === 'hour'
                    ? 'bg-zinc-200 dark:bg-zinc-700'
                    : ''
                }`}
              >
                <TextInput
                  value={hourText}
                  onChangeText={updateHourText}
                  onFocus={() => setMode('hour')}
                  keyboardType="number-pad"
                  maxLength={2}
                  selectTextOnFocus
                  accessibilityLabel="Hour, 24-hour clock"
                  className="w-10 text-center text-2xl font-bold text-zinc-900 dark:text-zinc-50 p-0"
                />
              </TouchableOpacity>
              <Text className="text-2xl font-bold text-zinc-300 dark:text-zinc-600 mx-1">
                :
              </Text>
              <TouchableOpacity
                onPress={() => setMode('minute')}
                className={`px-3 py-1.5 rounded-md ${
                  mode === 'minute'
                    ? 'bg-zinc-200 dark:bg-zinc-700'
                    : ''
                }`}
              >
                <TextInput
                  value={minuteText}
                  onChangeText={updateMinuteText}
                  onFocus={() => setMode('minute')}
                  keyboardType="number-pad"
                  maxLength={2}
                  selectTextOnFocus
                  accessibilityLabel="Minute"
                  className="w-10 text-center text-2xl font-bold text-zinc-900 dark:text-zinc-50 p-0"
                />
              </TouchableOpacity>
            </View>

            {/* Quick presets */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="w-full mb-4"
            >
              {QUICK_PRESETS.map(preset => {
                const { hour, minute } = parseTime(preset);
                const active = draftHour === hour && draftMinute === minute;
                return (
                  <TouchableOpacity
                    key={preset}
                    onPress={() => applyDraft(hour, minute)}
                    className={`mr-1.5 px-2.5 py-1 rounded-md border ${
                      active
                        ? 'bg-zinc-900 dark:bg-zinc-50 border-zinc-900 dark:border-zinc-50'
                        : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    <Text
                      className={`text-xs font-medium ${
                        active
                          ? 'text-zinc-50 dark:text-zinc-900'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {formatTimeDisplay(preset)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Clock dial */}
            <View
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderGrant={setFromDial}
              onResponderMove={setFromDial}
              style={[styles.dial, isDark ? styles.dialDark : styles.dialLight]}
            >
              <View
                pointerEvents="none"
                style={[
                  styles.dialInnerRing,
                  isDark ? styles.dialInnerRingDark : styles.dialInnerRingLight,
                ]}
              />
              {Array.from({ length: 12 }, (_, index) => {
                const hourNumber = index === 0 ? 12 : index;
                const minuteNumber = index * 5;
                const selected =
                  mode === 'hour'
                    ? hourNumber === hour12
                    : minuteNumber === draftMinute;
                const point = DIAL_POINTS[index];
                return (
                  <View
                    key={index}
                    pointerEvents="none"
                    style={[
                      styles.dialLabel,
                      point,
                      selected
                        ? isDark
                          ? styles.selectedLabelDark
                          : styles.selectedLabel
                        : undefined,
                    ]}
                  >
                    <Text
                      style={[
                        selected
                          ? isDark
                            ? styles.selectedLabelTextDark
                            : styles.selectedLabelText
                          : isDark
                          ? styles.labelDark
                          : styles.labelLight,
                        mode === 'hour'
                          ? styles.hourLabelText
                          : styles.minuteLabelText,
                        selected ? undefined : styles.regularLabelText,
                      ]}
                    >
                      {mode === 'hour'
                        ? String(hourNumber)
                        : String(minuteNumber).padStart(2, '0')}
                    </Text>
                  </View>
                );
              })}
              <View
                pointerEvents="none"
                style={[styles.handPivot, activeHandRotation]}
              >
                <View
                  style={[
                    mode === 'hour' ? styles.hourHand : styles.minuteHand,
                    isDark
                      ? mode === 'hour'
                        ? styles.hourHandDark
                        : styles.minuteHandDark
                      : undefined,
                  ]}
                />
              </View>
              <View
                pointerEvents="none"
                style={[
                  styles.dialCenterOuter,
                  isDark ? styles.dialCenterOuterDark : undefined,
                ]}
              >
                <View
                  style={[
                    styles.dialCenterInner,
                    isDark ? styles.dialCenterInnerDark : undefined,
                  ]}
                />
              </View>
            </View>

            {/* Action buttons */}
            <View className="flex-row gap-2 w-full mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800">
              <TouchableOpacity
                onPress={() => setOpen(false)}
                className="flex-1 py-2.5 rounded-md border border-zinc-200 dark:border-zinc-700 items-center"
              >
                <Text className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirm}
                disabled={!canConfirm}
                className={`flex-1 py-2.5 rounded-md items-center ${
                  canConfirm
                    ? 'bg-zinc-900 dark:bg-zinc-50'
                    : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              >
                <Text
                  className={`text-sm font-medium ${
                    canConfirm
                      ? 'text-zinc-50 dark:text-zinc-900'
                      : 'text-zinc-500'
                  }`}
                >
                  Apply
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

export default TimePicker;
