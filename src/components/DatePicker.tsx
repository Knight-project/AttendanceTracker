import React, { useMemo, useState } from 'react';
import { Modal, Pressable, Text, TouchableOpacity, View } from 'react-native';
import {
  formatDateISO,
  formatDisplayDate,
  parseDateISO,
} from '../services/attendanceService';
import Icon from './Icon';

interface DatePickerProps {
  label?: string;
  value: string; // YYYY-MM-DD
  onChange: (dateISO: string) => void;
}

const WEEKDAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const DatePicker: React.FC<DatePickerProps> = ({ label, value, onChange }) => {
  const [open, setOpen] = useState(false);
  const initialDate = useMemo(() => parseDateISO(value), [value]);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const openModal = () => {
    const parsed = parseDateISO(value);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
    setOpen(true);
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();

  const cells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(day);
  }

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    undefined,
    { month: 'long', year: 'numeric' },
  );

  return (
    <View className="mb-4">
      {label ? (
        <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50 mb-1.5">
          {label}
        </Text>
      ) : null}
      <TouchableOpacity
        onPress={openModal}
        className="border border-zinc-200 dark:border-zinc-800 rounded-md px-3 py-2.5 bg-white dark:bg-zinc-950 flex-row justify-center items-center"
      >
        <View className="mr-2">
          <Icon name="calendar" size={14} color="#71717a" />
        </View>
        <Text className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
          {formatDisplayDate(value)}
        </Text>
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          onPress={() => setOpen(false)}
          className="flex-1 bg-black/40 justify-center px-5"
        >
          <Pressable
            onPress={() => {}}
            className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-4"
          >
            {/* Month navigation */}
            <View className="flex-row justify-between items-center mb-4">
              <TouchableOpacity
                onPress={() => shiftMonth(-1)}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                className="w-8 h-8 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center"
              >
                <Icon name="back" size={16} color="#71717a" />
              </TouchableOpacity>
              <Text className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {monthLabel}
              </Text>
              <TouchableOpacity
                onPress={() => shiftMonth(1)}
                accessibilityRole="button"
                accessibilityLabel="Next month"
                className="w-8 h-8 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center justify-center"
              >
                <Icon name="next" size={16} color="#71717a" />
              </TouchableOpacity>
            </View>

            {/* Weekday headers */}
            <View className="flex-row mb-1">
              {WEEKDAY_HEADERS.map(dayName => (
                <View key={dayName} className="flex-1 items-center">
                  <Text className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
                    {dayName}
                  </Text>
                </View>
              ))}
            </View>

            {/* Day grid */}
            <View className="flex-row flex-wrap">
              {cells.map((day, idx) => {
                if (day === null) {
                  return (
                    <View key={`empty-${idx}`} className="w-[14.28%] h-9" />
                  );
                }
                const cellISO = formatDateISO(
                  new Date(viewYear, viewMonth, day),
                );
                const isSelected = cellISO === value;
                const isToday = cellISO === formatDateISO(new Date());
                return (
                  <TouchableOpacity
                    key={cellISO}
                    onPress={() => {
                      onChange(cellISO);
                      setOpen(false);
                    }}
                    className={`w-[14.28%] h-9 items-center justify-center rounded-md ${
                      isSelected
                        ? 'bg-zinc-900 dark:bg-zinc-50'
                        : isToday
                        ? 'bg-zinc-100 dark:bg-zinc-800'
                        : ''
                    }`}
                  >
                    <Text
                      className={`text-sm ${
                        isSelected
                          ? 'text-zinc-50 dark:text-zinc-900 font-semibold'
                          : isToday
                          ? 'text-zinc-900 dark:text-zinc-50 font-medium'
                          : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Footer actions */}
            <View className="flex-row gap-2 mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800">
              <TouchableOpacity
                onPress={() => {
                  onChange(formatDateISO(new Date()));
                  setOpen(false);
                }}
                className="flex-1 py-2 rounded-md bg-zinc-100 dark:bg-zinc-800 items-center"
              >
                <Text className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Today
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setOpen(false)}
                className="flex-1 py-2 rounded-md border border-zinc-200 dark:border-zinc-700 items-center"
              >
                <Text className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Close
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

export default DatePicker;
