declare module 'lucide-react-native' {
  import React from 'react';
  interface LucideProps {
    size?: number;
    color?: string;
    strokeWidth?: number;
  }
  type LucideIcon = React.FC<LucideProps>;

  export const ChevronLeft: LucideIcon;
  export const ChevronRight: LucideIcon;
  export const ChevronDown: LucideIcon;
  export const Calendar: LucideIcon;
  export const Check: LucideIcon;
  export const Clock: LucideIcon;
  export const X: LucideIcon;
  export const Pencil: LucideIcon;
  export const Home: LucideIcon;
  export const Plus: LucideIcon;
  export const Settings: LucideIcon;
  export const Share2: LucideIcon;
  export const Minus: LucideIcon;
  export const Trash2: LucideIcon;
  export const List: LucideIcon;
  export const CalendarDays: LucideIcon;
  export const Sun: LucideIcon;
  export const Moon: LucideIcon;
  export const Smartphone: LucideIcon;
  export const BarChart3: LucideIcon;
  export const Copy: LucideIcon;
  export const ClipboardPaste: LucideIcon;
  export const FileJson: LucideIcon;
}
