/**
 * @format
 */

import 'react-native-gesture-handler';
import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { registerClassNotificationBackgroundHandler } from './src/services/notificationService';

registerClassNotificationBackgroundHandler();
AppRegistry.registerComponent(appName, () => App);
