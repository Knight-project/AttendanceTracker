/**
 * Separator — shadcn/ui-style thin divider.
 *
 * Usage:
 *   <Separator />                     — full-width horizontal
 *   <Separator orientation="vertical" className="h-4" />
 */

import React from 'react';
import { View } from 'react-native';
import { cn } from '../lib/utils';

interface SeparatorProps {
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

export const Separator: React.FC<SeparatorProps> = ({
  orientation = 'horizontal',
  className,
}) => (
  <View
    className={cn(
      'bg-zinc-200 dark:bg-zinc-800',
      orientation === 'horizontal' ? 'h-px w-full' : 'w-px h-full',
      className,
    )}
  />
);

export default Separator;
