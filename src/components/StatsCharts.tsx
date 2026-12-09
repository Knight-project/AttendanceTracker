import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useColorScheme } from 'nativewind';
import { AttendanceRecord, ClassSchedule } from '../services/storage';
import { CourseStats, parseDateISO, SHORT_DAYS_OF_WEEK } from '../services/attendanceService';

// ─── Donut chart ─────────────────────────────────────────────────────────────

const RING = 120;
const HALF = RING / 2;
const THICK = 16;

const s = StyleSheet.create({
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  base: { position: 'absolute', width: RING, height: RING, borderRadius: HALF },
  halfClip: { position: 'absolute', width: HALF, height: RING, overflow: 'hidden', top: 0 },
  halfCircle: { position: 'absolute', width: RING, height: RING, borderRadius: HALF, top: 0 },
  hole: {
    width: RING - THICK * 2,
    height: RING - THICK * 2,
    borderRadius: (RING - THICK * 2) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

interface DonutProps { attended: number; missed: number; percentage: number | null }

export const AttendancePieChart: React.FC<DonutProps> = ({ attended, missed, percentage }) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const total = attended + missed;
  const attendedPct = total > 0 ? Math.round((attended / total) * 100) : 0;
  const missedPct  = total > 0 ? 100 - attendedPct : 0;
  const deg = total > 0 ? (attended / total) * 360 : 0;
  const rightRot = Math.min(Math.max(deg, 0), 180);
  const leftRot  = Math.max(Math.min(deg, 360) - 180, 0);

  // tokens
  const fillColor  = isDark ? '#fafafa' : '#18181b';   // primary
  const emptyColor = isDark ? '#27272a' : '#e4e4e7';   // border/muted
  const badColor   = '#ef4444';                         // destructive
  const holeBg     = isDark ? '#09090b' : '#ffffff';

  return (
    <View className="p-5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 mb-4">
      <Text className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 mb-0.5">
        Attendance breakdown
      </Text>
      <Text className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
        Attended vs. missed classes overall
      </Text>

      <View className="flex-row items-center">
        {/* Donut */}
        <View style={s.ring}>
          <View style={[s.base, { backgroundColor: total === 0 ? emptyColor : badColor }]} />
          {total > 0 && (
            <>
              <View style={[s.halfClip, { left: HALF }]}>
                <View style={[s.halfCircle, { left: -HALF, backgroundColor: fillColor, transform: [{ rotate: `${rightRot - 180}deg` }] }]} />
              </View>
              <View style={[s.halfClip, { left: 0 }]}>
                <View style={[s.halfCircle, { left: 0, backgroundColor: fillColor, transform: [{ rotate: `${leftRot - 180}deg` }] }]} />
              </View>
            </>
          )}
          <View style={[s.hole, { backgroundColor: holeBg }]}>
            <Text className="text-lg font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
              {percentage === null ? '—' : `${percentage}%`}
            </Text>
            <Text className="text-[10px] text-zinc-500 dark:text-zinc-400">
              {total} marked
            </Text>
          </View>
        </View>

        {/* Legend */}
        <View className="flex-1 ml-5 gap-3">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center">
              <View className="w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: fillColor }} />
              <Text className="text-xs text-zinc-700 dark:text-zinc-300">Attended</Text>
            </View>
            <Text className="text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {attended} ({attendedPct}%)
            </Text>
          </View>
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center">
              <View className="w-2.5 h-2.5 rounded-full mr-2 bg-red-500" />
              <Text className="text-xs text-zinc-700 dark:text-zinc-300">Missed</Text>
            </View>
            <Text className="text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {missed} ({missedPct}%)
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

// ─── Course distribution bars ────────────────────────────────────────────────

interface CourseDistributionChartProps { courses: CourseStats[]; threshold: number }

export const CourseDistributionChart: React.FC<CourseDistributionChartProps> = ({ courses, threshold }) => {
  if (courses.length === 0) return null;

  return (
    <View className="p-5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 mb-4">
      <Text className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 mb-0.5">
        Course performance
      </Text>
      <Text className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
        Each subject against your {threshold}% target
      </Text>

      <View className="gap-3">
        {courses.map(course => {
          const pct = Math.min(Math.max(course.percentage ?? 0, 0), 100);
          const isBelow   = course.status === 'below-threshold';
          const isWarning = course.status === 'warning';

          const barClass = isBelow
            ? 'bg-red-500'
            : isWarning
            ? 'bg-amber-500'
            : 'bg-zinc-900 dark:bg-zinc-100';

          const badgeContainer = isBelow
            ? 'bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800'
            : isWarning
            ? 'bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800'
            : 'bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700';

          const badgeText = isBelow
            ? 'text-red-600 dark:text-red-400'
            : isWarning
            ? 'text-amber-600 dark:text-amber-400'
            : 'text-zinc-600 dark:text-zinc-400';

          const badgeLabel = isBelow ? 'At risk' : isWarning ? 'Warning' : 'On track';

          return (
            <View
              key={course.courseName}
              className="p-3 rounded-md border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900"
            >
              <View className="flex-row justify-between items-center mb-2">
                <Text
                  className="text-sm font-medium text-zinc-900 dark:text-zinc-50 flex-1 mr-2"
                  numberOfLines={1}
                >
                  {course.courseName}
                </Text>
                <View className="flex-row items-center gap-2">
                  <View className={`px-2 py-0.5 rounded-full ${badgeContainer}`}>
                    <Text className={`text-[10px] font-medium ${badgeText}`}>
                      {badgeLabel}
                    </Text>
                  </View>
                  <Text className="text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {course.percentage === null ? '—' : `${course.percentage}%`}
                  </Text>
                </View>
              </View>

              {/* Bar */}
              <View className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden">
                <View className={`h-full rounded-full ${barClass}`} style={{ width: `${pct}%` }} />
              </View>

              <View className="flex-row justify-between items-center mt-1.5">
                <Text className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {course.attendedCount} attended · {course.missedCount} missed
                </Text>
                <Text className="text-[11px] text-zinc-400 dark:text-zinc-500">
                  Target {threshold}%
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
};

// ─── Weekday distribution bars ────────────────────────────────────────────────

interface WeekdayDistributionChartProps { records: AttendanceRecord[]; schedules: ClassSchedule[] }

export const WeekdayDistributionChart: React.FC<WeekdayDistributionChartProps> = ({ records }) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const counts = SHORT_DAYS_OF_WEEK.map(() => ({ attended: 0, missed: 0 }));
  for (const record of records) {
    const day = parseDateISO(record.date).getDay();
    if (record.status === 'attended') counts[day].attended += 1;
    else if (record.status === 'missed') counts[day].missed += 1;
  }
  const maxTotal = Math.max(1, ...counts.map(c => c.attended + c.missed));

  return (
    <View className="p-5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 mb-4">
      <Text className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 mb-0.5">
        Weekly activity
      </Text>
      <Text className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
        Attended and missed classes by day of week
      </Text>

      <View className="flex-row items-end justify-between h-24 px-1">
        {SHORT_DAYS_OF_WEEK.map((label, idx) => {
          const { attended, missed } = counts[idx];
          const total = attended + missed;
          const barH = total > 0 ? Math.max(10, Math.round((total / maxTotal) * 72)) : 4;
          const attendedH = total > 0 ? Math.round((attended / total) * barH) : 0;
          const missedH   = barH - attendedH;

          return (
            <View key={label} className="items-center flex-1">
              <Text className="text-[9px] font-medium text-zinc-400 dark:text-zinc-500 mb-1">
                {total > 0 ? total : ''}
              </Text>
              <View
                className="w-5 rounded-t-sm overflow-hidden justify-end"
                style={{ height: barH, backgroundColor: isDark ? '#27272a' : '#e4e4e7' }}
              >
                {total === 0 ? null : (
                  <>
                    {missedH > 0 && (
                      <View style={{ height: missedH, backgroundColor: '#ef4444' }} />
                    )}
                    {attendedH > 0 && (
                      <View style={{ height: attendedH, backgroundColor: isDark ? '#fafafa' : '#18181b' }} />
                    )}
                  </>
                )}
              </View>
              <Text className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mt-1">
                {label}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Legend */}
      <View className="flex-row items-center gap-4 mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
        <View className="flex-row items-center gap-1.5">
          <View className="w-2 h-2 rounded-full" style={{ backgroundColor: isDark ? '#fafafa' : '#18181b' }} />
          <Text className="text-[11px] text-zinc-500 dark:text-zinc-400">Attended</Text>
        </View>
        <View className="flex-row items-center gap-1.5">
          <View className="w-2 h-2 rounded-full bg-red-500" />
          <Text className="text-[11px] text-zinc-500 dark:text-zinc-400">Missed</Text>
        </View>
      </View>
    </View>
  );
};
