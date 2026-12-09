import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Icon, { IconName } from './Icon';
import { cn } from '../lib/utils';
import { useTheme } from '../lib/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  className?: string;
  icon?: IconName;
  size?: 'sm' | 'default' | 'lg';
}

const VARIANT_CONTAINER: Record<ButtonVariant, string> = {
  primary:   'bg-zinc-900 dark:bg-zinc-50 active:opacity-90',
  secondary: 'bg-zinc-100 dark:bg-zinc-800 active:opacity-90',
  danger:    'bg-red-500 dark:bg-red-600 active:opacity-90',
  outline:   'bg-transparent border border-zinc-200 dark:border-zinc-700 active:bg-zinc-50 dark:active:bg-zinc-800',
  ghost:     'bg-transparent active:bg-zinc-100 dark:active:bg-zinc-800',
};

const VARIANT_TEXT: Record<ButtonVariant, string> = {
  primary:   'text-zinc-50 dark:text-zinc-900',
  secondary: 'text-zinc-900 dark:text-zinc-50',
  danger:    'text-white',
  outline:   'text-zinc-900 dark:text-zinc-50',
  ghost:     'text-zinc-900 dark:text-zinc-50',
};

const SIZE_CONTAINER: Record<string, string> = {
  sm:      'px-3 py-2',
  default: 'px-4 py-2.5',
  lg:      'px-6 py-3',
};

const SIZE_TEXT: Record<string, string> = {
  sm:      'text-xs',
  default: 'text-sm',
  lg:      'text-base',
};

// Resolved against theme tokens (zinc foreground on dark = #18181b, on light = #fafafa)
const ICON_COLOR_LIGHT: Record<ButtonVariant, string> = {
  primary:   '#fafafa',   // primaryForeground
  secondary: '#18181b',   // secondaryForeground
  danger:    '#fafafa',   // destructiveForeground
  outline:   '#18181b',   // foreground
  ghost:     '#18181b',
};

const ICON_COLOR_DARK: Record<ButtonVariant, string> = {
  primary:   '#18181b',   // primaryForeground dark
  secondary: '#fafafa',
  danger:    '#fafafa',
  outline:   '#fafafa',
  ghost:     '#fafafa',
};

const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  className = '',
  icon,
  size = 'default',
}) => {
  const { isDark } = useTheme();
  const iconColor = isDark ? ICON_COLOR_DARK[variant] : ICON_COLOR_LIGHT[variant];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
      className={cn(
        'rounded-md flex-row items-center justify-center',
        SIZE_CONTAINER[size],
        VARIANT_CONTAINER[variant],
        disabled && 'opacity-50',
        className,
      )}
    >
      {icon ? (
        <View className="mr-1.5">
          <Icon
            name={icon}
            size={size === 'sm' ? 14 : size === 'lg' ? 18 : 15}
            color={iconColor}
          />
        </View>
      ) : null}
      <Text
        className={cn(
          'font-semibold tracking-tight',
          SIZE_TEXT[size],
          VARIANT_TEXT[variant],
        )}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
};

export default Button;
