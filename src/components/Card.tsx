/**
 * Card — shadcn/ui-style surface component.
 *
 * Slots:
 *   <Card>              — the outer bordered surface
 *   <CardHeader>        — top padding zone (title + description)
 *   <CardTitle>         — h3-equivalent heading
 *   <CardDescription>   — muted sub-heading
 *   <CardContent>       — main body area
 *   <CardFooter>        — bottom row (actions, meta)
 *
 * Usage:
 *   <Card>
 *     <CardHeader>
 *       <CardTitle>Attendance</CardTitle>
 *       <CardDescription>This semester</CardDescription>
 *     </CardHeader>
 *     <CardContent>...</CardContent>
 *     <CardFooter>...</CardFooter>
 *   </Card>
 */

import React from 'react';
import { Text, View, ViewProps } from 'react-native';
import { cn } from '../lib/utils';

// ─── Card ─────────────────────────────────────────────────────────────────────

interface CardProps extends ViewProps {
  className?: string;
}

export const Card: React.FC<CardProps> = ({ className, children, ...rest }) => (
  <View
    className={cn(
      'rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900',
      className,
    )}
    {...rest}
  >
    {children}
  </View>
);

// ─── CardHeader ───────────────────────────────────────────────────────────────

export const CardHeader: React.FC<CardProps> = ({
  className,
  children,
  ...rest
}) => (
  <View className={cn('flex-col space-y-1.5 p-6', className)} {...rest}>
    {children}
  </View>
);

// ─── CardTitle ────────────────────────────────────────────────────────────────

interface CardTitleProps {
  children: React.ReactNode;
  className?: string;
}

export const CardTitle: React.FC<CardTitleProps> = ({
  children,
  className,
}) => (
  <Text
    className={cn(
      'text-lg font-semibold leading-none tracking-tight text-zinc-900 dark:text-zinc-50',
      className,
    )}
  >
    {children}
  </Text>
);

// ─── CardDescription ─────────────────────────────────────────────────────────

export const CardDescription: React.FC<CardTitleProps> = ({
  children,
  className,
}) => (
  <Text
    className={cn(
      'text-sm text-zinc-500 dark:text-zinc-400',
      className,
    )}
  >
    {children}
  </Text>
);

// ─── CardContent ─────────────────────────────────────────────────────────────

export const CardContent: React.FC<CardProps> = ({
  className,
  children,
  ...rest
}) => (
  <View className={cn('p-6 pt-0', className)} {...rest}>
    {children}
  </View>
);

// ─── CardFooter ──────────────────────────────────────────────────────────────

export const CardFooter: React.FC<CardProps> = ({
  className,
  children,
  ...rest
}) => (
  <View
    className={cn('flex-row items-center p-6 pt-0', className)}
    {...rest}
  >
    {children}
  </View>
);
