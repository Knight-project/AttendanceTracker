import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Icon from './Icon';

interface HeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}

const Header: React.FC<HeaderProps> = ({ title, subtitle, onBack, rightAction }) => {
  return (
    <View className="px-4 pt-4 pb-3 bg-white dark:bg-zinc-950 flex-row items-center justify-between border-b border-zinc-100 dark:border-zinc-900">
      <View className="flex-row items-center flex-1 mr-2">
        {onBack && (
          <TouchableOpacity
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="mr-3 w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 items-center justify-center"
          >
            <Icon name="back" size={16} color="#71717a" />
          </TouchableOpacity>
        )}
        <View className="flex-1">
          <Text
            className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50"
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5"
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {rightAction}
    </View>
  );
};

export default Header;
