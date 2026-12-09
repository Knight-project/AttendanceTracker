# Attendance Tracker

A React Native Android app for students to track class attendance across semesters. All data is stored locally on the device — no account, no internet required.

---

## What It Does

### Today Screen (Home)
- Shows all classes scheduled for the selected date.
- Navigate day-by-day with back/forward buttons.
- Mark each class as **Attended** or **Missed** with one tap.
- Cancel a class for that day without deleting it from the schedule.
- Add a one-off **Extra class** (course name, teacher, time) to any date.
- Displays a hero card with your current overall attendance percentage and health status (On track / Near target / Below target).
- First-run tutorial walks through the core features; replay it any time from Settings.

### Routine Screen (Schedule)
- View your full weekly class schedule.
- Filter and sort by day, course name, or time.
- Add, edit, or delete class entries via a 3-step modal form:
  - **Step 1**: Course name + teacher name.
  - **Step 2**: Day of week + start time.
  - **Step 3**: Duration (preset or custom), reminder before class, after-class check-in toggle, planned total classes.
- Set recurring **Days Off** (by specific date or by weekday). Days off cancel all classes on those dates and exclude them from attendance statistics.
- Floating **+** button above the nav bar; form adapts to keyboard.

### Statistics Screen
- Overall attendance percentage across all marked classes in the current semester.
- **Recovery hint**: how many consecutive classes you must attend to reach your target.
- Missed class history: every missed session listed by course, date, teacher, and time range.
- **Charts**: attendance distribution by weekday; course performance breakdown.

### Semester Screen
- Manage the active semester: edit name, start date, end date.
- Close the active semester and start a new one (archives the old one with a snapshot).
- View all archived semesters with their overall attendance stats.
- **Export** any semester as a structured Markdown report (shared via the system share sheet): overview table, per-course breakdown, missed class log.
- Delete archived semesters.

### Settings Screen
- Set the **attendance threshold** (default 75%; presets + custom input). Used to calculate health status and recovery hints.
- Set a **default class duration** (presets: 30, 45, 60, 75, 90, 120 min; or type a custom value).
- **Appearance**: Light, Dark, or System (follows device setting).
- **Enable class notifications**: request device permission for local reminders.
- Replay the first-run tutorial.

---

## Notifications
- Local reminders fire N minutes before each class (set per class in the Routine form).
- After-class **check-in** notifications deliver Attended / Missed action buttons when a class ends (optional per class, requires notification permission).
- Uses `@notifee/react-native` with a bundled reminder sound.
- Notifications are synced automatically when schedules or settings change.

---

## Data Storage
- All data is stored locally using **MMKV** (`react-native-mmkv`) — fast, synchronous, no network.
- Storage keys: weekly schedule, attendance records, daily overrides, days off, semester data, app settings.
- No login, no cloud sync, no analytics.

---

## Tech Stack

| Layer | Library |
|---|---|
| Framework | React Native 0.88 / React 19 |
| Navigation | React Navigation 7 (native stack) |
| Styling | NativeWind 4 (Tailwind CSS for RN) + shadcn design tokens |
| Storage | react-native-mmkv 4 |
| Notifications | @notifee/react-native 9 |
| Icons | Lucide (via lucide-react-native + react-native-svg) |
| Language | TypeScript 6 |

---

## Design System
- **shadcn-style** zinc color scale throughout (zinc-50 → zinc-950).
- Full dark mode support — every surface, text, border, and icon adapts.
- `useTheme()` hook exposes resolved token values for imperative color usage.
- `cn()` utility for conditional NativeWind class merging.
- Component library: `Card`, `Badge`, `Button`, `Input`, `Separator`, `EmptyState`, `Icon`, `DropdownPicker`, `TimePicker`, `DatePicker`.
- Lucide icon set (outlined, 2px stroke, consistent sizing).

---

## Project Structure

```
src/
├── components/       # Reusable UI components
├── screens/          # HomeScreen, ScheduleScreen, StatisticsScreen, SemesterScreen, SettingsScreen
├── services/
│   ├── storage.ts            # MMKV read/write, data types
│   ├── attendanceService.ts  # Business logic: stats, schedules, overrides, export
│   └── notificationService.ts # Local notification scheduling
├── lib/
│   ├── theme.ts      # useTheme() hook, color tokens, spacing, typography
│   └── utils.ts      # cn() class name merger
├── navigation/       # AppNavigator (native stack)
├── styles/           # colors.ts token definitions
└── types/            # TypeScript declaration shims
```

---

## Building

**Requirements**: Node ≥ 22, JDK 17+ (Android Studio JBR works), Android SDK.

```sh
# Set JVM (Windows — point to Android Studio's bundled JRE)
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"

# Install dependencies
npm install

# Start Metro bundler
npm start

# Build + install debug APK on connected device
npm run android

# Build release APK
cd android
.\gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk
```

> **Note**: `react-native-svg` requires a full native build. If the app crashes on launch after installing, rebuild the APK — the native module must be compiled in.
