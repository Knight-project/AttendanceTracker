import React, { useEffect, useRef } from 'react';
import { Animated, Text, TouchableOpacity, View } from 'react-native';
import {
  AttendanceHealth,
  formatTimeRange,
} from '../services/attendanceService';
import { AttendanceStatus } from '../services/storage';
import AnimatedEntry from './AnimatedEntry';
import Icon from './Icon';

interface AttendanceCardProps {
  courseName: string;
  teacherName: string;
  time: string;
  durationMinutes: number;
  attendedCount: number;
  markedCount: number;
  plannedTotal?: number;
  attendancePercentage: number | null;
  health: AttendanceHealth;
  attendanceStatus: AttendanceStatus | null;
  isCancelled?: boolean;
  isExtraClass?: boolean;
  onMarkAttendance: (status: AttendanceStatus | null) => void;
  onToggleCancel?: () => void;
}

// shadcn-style: neutral badges, red for below threshold
const HEALTH_BADGE: Record<
  AttendanceHealth,
  { container: string; text: string; label: string }
> = {
  'below-threshold': {
    container: 'bg-red-50 dark:bg-red-950',
    text: 'text-red-600 dark:text-red-400',
    label: 'Below target',
  },
  warning: {
    container: 'bg-amber-50 dark:bg-amber-950',
    text: 'text-amber-600 dark:text-amber-400',
    label: 'Near target',
  },
  ok: {
    container: 'bg-zinc-100 dark:bg-zinc-800',
    text: 'text-zinc-600 dark:text-zinc-400',
    label: 'On track',
  },
  unmarked: {
    container: 'bg-zinc-100 dark:bg-zinc-800',
    text: 'text-zinc-500 dark:text-zinc-400',
    label: 'Not started',
  },
};

const AttendanceCard: React.FC<AttendanceCardProps> = ({
  courseName,
  teacherName,
  time,
  durationMinutes,
  attendedCount,
  markedCount,
  plannedTotal = 0,
  attendancePercentage,
  health,
  attendanceStatus,
  isCancelled = false,
  isExtraClass = false,
  onMarkAttendance,
  onToggleCancel,
}) => {
  const badge = HEALTH_BADGE[health];
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scale, {
        toValue: 1.012,
        speed: 28,
        bounciness: 4,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        speed: 24,
        bounciness: 2,
        useNativeDriver: true,
      }),
    ]).start();
  }, [attendanceStatus, scale]);

  const cardSurface = isCancelled
    ? 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
    : health === 'below-threshold'
    ? 'bg-white dark:bg-zinc-900 border-red-100 dark:border-red-900'
    : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800';

  return (
    <AnimatedEntry>
      <Animated.View
        style={{ transform: [{ scale }] }}
        className={`p-4 mb-3 rounded-lg border ${cardSurface}`}
      >
        <View className="flex-row justify-between items-start">
          <View className="flex-1 mr-3">
            <View className="flex-row items-center flex-wrap gap-1.5">
              <Text
                className={`text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 ${
                  isCancelled ? 'line-through opacity-50' : ''
                }`}
              >
                {courseName}
              </Text>
              {isExtraClass ? (
                <View className="px-2 py-0.5 rounded-sm bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                  <Text className="text-[10px] font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    Extra
                  </Text>
                </View>
              ) : null}
              {isCancelled ? (
                <View className="px-2 py-0.5 rounded-sm bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                  <Text className="text-[10px] font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    Cancelled
                  </Text>
                </View>
              ) : null}
            </View>

            {teacherName ? (
              <Text className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                {teacherName}
              </Text>
            ) : null}

            <View className="flex-row items-center mt-1.5">
              <Icon name="clock" size={12} color="#71717a" />
              <Text className="text-xs text-zinc-500 dark:text-zinc-400 ml-1.5">
                {formatTimeRange(time, durationMinutes)}
              </Text>
            </View>
          </View>

          {/* Percentage badge */}
          <View className={`px-3 py-2 rounded-md ${badge.container} items-end`}>
            <Text className={`text-lg font-bold tabular-nums ${badge.text}`}>
              {attendancePercentage !== null ? `${attendancePercentage}%` : '—'}
            </Text>
            <Text
              className={`text-[9px] font-medium uppercase tracking-wider ${badge.text}`}
            >
              {badge.label}
            </Text>
          </View>
        </View>

        {/* Footer row */}
        <View className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex-row items-center justify-between">
          <View className="flex-1 mr-2">
            <Text className="text-xs text-zinc-600 dark:text-zinc-400">
              {attendedCount} of {markedCount} attended
            </Text>
            {plannedTotal > 0 ? (
              <Text className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                {plannedTotal} planned total
              </Text>
            ) : null}
          </View>

          <View className="flex-row items-center gap-1.5">
            {!isCancelled && (
              <>
                {/* Present button */}
                <TouchableOpacity
                  onPress={() =>
                    onMarkAttendance(
                      attendanceStatus === 'attended' ? null : 'attended',
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Mark ${courseName} attended`}
                  accessibilityState={{ selected: attendanceStatus === 'attended' }}
                  className={`flex-row items-center px-2.5 py-2 rounded-md border ${
                    attendanceStatus === 'attended'
                      ? 'bg-zinc-900 dark:bg-zinc-50 border-zinc-900 dark:border-zinc-50'
                      : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700'
                  }`}
                >
                  <Icon
                    name="check"
                    size={13}
                    color={attendanceStatus === 'attended' ? '#09090b' : '#71717a'}
                  />
                  <Text
                    className={`text-xs font-medium ml-1 ${
                      attendanceStatus === 'attended'
                        ? 'text-zinc-900 dark:text-zinc-900'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Present
                  </Text>
                </TouchableOpacity>

                {/* Missed button */}
                <TouchableOpacity
                  onPress={() =>
                    onMarkAttendance(
                      attendanceStatus === 'missed' ? null : 'missed',
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Mark ${courseName} missed`}
                  accessibilityState={{ selected: attendanceStatus === 'missed' }}
                  className={`flex-row items-center px-2.5 py-2 rounded-md border ${
                    attendanceStatus === 'missed'
                      ? 'bg-red-500 dark:bg-red-600 border-red-500 dark:border-red-600'
                      : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700'
                  }`}
                >
                  <Icon
                    name="close"
                    size={13}
                    color={attendanceStatus === 'missed' ? '#ffffff' : '#71717a'}
                  />
                  <Text
                    className={`text-xs font-medium ml-1 ${
                      attendanceStatus === 'missed'
                        ? 'text-white'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Missed
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {onToggleCancel ? (
              <TouchableOpacity
                onPress={onToggleCancel}
                accessibilityRole="button"
                accessibilityLabel={
                  isCancelled ? `Restore ${courseName}` : `Cancel ${courseName} today`
                }
                className="w-9 h-9 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center"
              >
                <Icon
                  name={isCancelled ? 'check' : 'skip'}
                  size={15}
                  color="#71717a"
                />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </Animated.View>
    </AnimatedEntry>
  );
};

export default AttendanceCard;
