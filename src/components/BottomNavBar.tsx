import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import { RootStackParamList } from '../navigation/AppNavigator';
import Icon, { IconName } from './Icon';

export const BOTTOM_NAV_HEIGHT = 80;

const NAVIGATION_ITEMS: {
  title: string;
  screen: keyof RootStackParamList;
  icon: IconName;
}[] = [
  { title: 'Today', screen: 'Home', icon: 'home' },
  { title: 'Routine', screen: 'Schedule', icon: 'routine' },
  { title: 'Stats', screen: 'Statistics', icon: 'chart' },
  { title: 'Semester', screen: 'Semester', icon: 'semester' },
  { title: 'Settings', screen: 'Settings', icon: 'settings' },
];

interface BottomNavBarProps {
  currentRoute: keyof RootStackParamList;
  onNavigate: (screen: keyof RootStackParamList) => void;
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 50,
    elevation: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
});

const BottomNavBar: React.FC<BottomNavBarProps> = ({
  currentRoute,
  onNavigate,
}) => {
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const bottomOffset = Math.max(insets.bottom, 10);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: bottomOffset }]}
    >
      <View className="p-1.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex-row">
        {NAVIGATION_ITEMS.map(item => {
          const active = item.screen === currentRoute;
          return (
            <TouchableOpacity
              key={item.screen}
              onPress={() => onNavigate(item.screen)}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              accessibilityState={{ selected: active }}
              className={`flex-1 min-w-0 items-center justify-center py-2.5 rounded-xl ${
                active ? 'bg-zinc-900 dark:bg-zinc-50' : ''
              }`}
            >
              <Icon
                name={item.icon}
                size={20}
                color={active ? (colorScheme === 'dark' ? '#09090b' : '#fafafa') : (colorScheme === 'dark' ? '#a1a1aa' : '#71717a')}
              />
              <Text
                numberOfLines={1}
                className={`text-[11px] font-semibold mt-1 ${
                  active
                    ? 'text-zinc-50 dark:text-zinc-950'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {item.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

export default BottomNavBar;
