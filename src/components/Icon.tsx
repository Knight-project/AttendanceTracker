/**
 * Icon wrapper — maps app icon names to Lucide icons.
 */
import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Calendar,
  Check,
  Clock,
  X,
  Pencil,
  Home,
  Plus,
  Settings,
  Share2,
  Minus,
  Trash2,
  List,
  CalendarDays,
  Sun,
  Moon,
  Smartphone,
  BarChart3,
  Copy,
  ClipboardPaste,
  FileJson,
} from 'lucide-react-native';

export type IconName =
  | 'back'
  | 'calendar'
  | 'check'
  | 'chevronDown'
  | 'clock'
  | 'close'
  | 'edit'
  | 'home'
  | 'plus'
  | 'settings'
  | 'share'
  | 'skip'
  | 'trash'
  | 'routine'
  | 'semester'
  | 'sun'
  | 'moon'
  | 'device'
  | 'chart'
  | 'copy'
  | 'paste'
  | 'schema'
  | 'next';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  rotate?: 90 | 180 | 270;
}

type LucideComponent = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const ICON_MAP: Record<IconName, LucideComponent> = {
  back: ChevronLeft,
  next: ChevronRight,
  chevronDown: ChevronDown,
  calendar: Calendar,
  check: Check,
  clock: Clock,
  close: X,
  edit: Pencil,
  home: Home,
  plus: Plus,
  settings: Settings,
  share: Share2,
  skip: Minus,
  trash: Trash2,
  routine: List,
  semester: CalendarDays,
  sun: Sun,
  moon: Moon,
  device: Smartphone,
  chart: BarChart3,
  copy: Copy,
  paste: ClipboardPaste,
  schema: FileJson,
};

const Icon: React.FC<IconProps> = ({ name, size = 20, color = '#18181b' }) => {
  const LucideIcon = ICON_MAP[name];
  return <LucideIcon size={size} color={color} strokeWidth={2} />;
};

export default Icon;
