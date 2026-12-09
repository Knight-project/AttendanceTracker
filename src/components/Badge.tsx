/**
 * Badge — shadcn/ui-style label chip.
 *
 * Variants match shadcn:
 *   default    — zinc-900 filled (primary)
 *   secondary  — zinc-100 filled
 *   destructive — red filled
 *   outline    — bordered, transparent bg
 *   success    — green (custom, not in shadcn web)
 *   warning    — amber (custom)
 *
 * Usage:
 *   <Badge>Default</Badge>
 *   <Badge variant="destructive">Below target</Badge>
 *   <Badge variant="outline">Extra</Badge>
 */

import React from 'react';
import { Text, View } from 'react-native';
import { cn } from '../lib/utils';

export type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline'
  | 'success'
  | 'warning';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
  textClassName?: string;
}

const CONTAINER: Record<BadgeVariant, string> = {
  default:
    'bg-zinc-900 dark:bg-zinc-50 border border-transparent',
  secondary:
    'bg-zinc-100 dark:bg-zinc-800 border border-transparent',
  destructive:
    'bg-red-500 dark:bg-red-600 border border-transparent',
  outline:
    'bg-transparent border border-zinc-200 dark:border-zinc-700',
  success:
    'bg-green-100 dark:bg-green-950 border border-transparent',
  warning:
    'bg-amber-100 dark:bg-amber-950 border border-transparent',
};

const LABEL: Record<BadgeVariant, string> = {
  default:   'text-zinc-50 dark:text-zinc-900',
  secondary: 'text-zinc-900 dark:text-zinc-50',
  destructive: 'text-white',
  outline:   'text-zinc-700 dark:text-zinc-300',
  success:   'text-green-700 dark:text-green-400',
  warning:   'text-amber-700 dark:text-amber-400',
};

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className,
  textClassName,
}) => (
  <View
    className={cn(
      'self-start flex-row items-center rounded-full px-2.5 py-0.5',
      CONTAINER[variant],
      className,
    )}
  >
    <Text
      className={cn(
        'text-xs font-semibold',
        LABEL[variant],
        textClassName,
      )}
    >
      {children}
    </Text>
  </View>
);

export default Badge;
