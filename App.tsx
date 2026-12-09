import './global.css';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StatusBar } from 'react-native';
import notifee from '@notifee/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import {
  createNavigationContainerRef,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Colors } from './src/styles/colors';

import { RootStackParamList } from './src/navigation/AppNavigator';
import HomeScreen from './src/screens/HomeScreen';
import ScheduleScreen from './src/screens/ScheduleScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import SemesterScreen from './src/screens/SemesterScreen';
import StatisticsScreen from './src/screens/StatisticsScreen';
import BottomNavBar from './src/components/BottomNavBar';
import { getSettings } from './src/services/storage';
import {
  handleClassNotificationEvent,
  requestClassNotificationPermission,
  syncClassNotifications,
} from './src/services/notificationService';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

function App(): React.JSX.Element {
  const { colorScheme, setColorScheme } = useColorScheme();
  const [currentRoute, setCurrentRoute] =
    useState<keyof RootStackParamList>('Home');

  useEffect(() => {
    const appearanceMode = getSettings().appearanceMode ?? 'system';
    if (appearanceMode !== 'system') {
      setColorScheme(appearanceMode);
    }
  }, [setColorScheme]);

  useEffect(() => {
    const reportNotificationError = (error: unknown) => {
      Alert.alert(
        'Class reminders',
        error instanceof Error
          ? error.message
          : 'Unable to update scheduled class reminders.',
      );
    };
    const unsubscribe = notifee.onForegroundEvent(event => {
      handleClassNotificationEvent(event).catch(reportNotificationError);
    });
    const initializeNotifications = async () => {
      await requestClassNotificationPermission();
      await syncClassNotifications();
    };
    initializeNotifications().catch(reportNotificationError);
    return unsubscribe;
  }, []);

  const syncRouteFromNavigator = useCallback(() => {
    if (!navigationRef.isReady()) {
      return;
    }
    const routeName = navigationRef.getCurrentRoute()?.name as
      | keyof RootStackParamList
      | undefined;
    if (routeName) {
      setCurrentRoute(routeName);
    }
  }, []);

  const handleTabNavigate = useCallback((screen: keyof RootStackParamList) => {
    if (!navigationRef.isReady()) {
      return;
    }
    setCurrentRoute(screen);
    navigationRef.navigate(screen);
  }, []);

  const isDarkMode = colorScheme === 'dark';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <NavigationContainer
        ref={navigationRef}
        onReady={syncRouteFromNavigator}
        onStateChange={syncRouteFromNavigator}
      >
        <Stack.Navigator
          initialRouteName="Home"
          screenOptions={{
            headerShown: false,
            animation: 'fade_from_bottom',
            animationDuration: 220,
            contentStyle: {
              backgroundColor: isDarkMode ? Colors.zinc[950] : Colors.background,
            },
          }}
        >
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Schedule" component={ScheduleScreen} />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          <Stack.Screen name="Semester" component={SemesterScreen} />
          <Stack.Screen name="Statistics" component={StatisticsScreen} />
        </Stack.Navigator>
      </NavigationContainer>
      <BottomNavBar
        currentRoute={currentRoute}
        onNavigate={handleTabNavigate}
      />
    </SafeAreaProvider>
  );
}

export default App;
