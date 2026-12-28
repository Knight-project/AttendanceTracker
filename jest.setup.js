/* eslint-env jest */
import mockSafeAreaContext from 'react-native-safe-area-context/jest/mock';

jest.mock('react-native-safe-area-context', () => mockSafeAreaContext);

jest.mock('@react-native-clipboard/clipboard', () => ({
  __esModule: true,
  default: {
    setString: jest.fn(),
    getString: jest.fn(() => Promise.resolve('')),
    hasString: jest.fn(() => Promise.resolve(false)),
  },
}));

jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    cancelTriggerNotification: jest.fn(() => Promise.resolve()),
    createChannel: jest.fn(() => Promise.resolve('class-reminders')),
    createTriggerNotification: jest.fn(() => Promise.resolve('notification')),
    getNotificationSettings: jest.fn(() =>
      Promise.resolve({ authorizationStatus: 0 }),
    ),
    getTriggerNotifications: jest.fn(() => Promise.resolve([])),
    onBackgroundEvent: jest.fn(),
    onForegroundEvent: jest.fn(() => jest.fn()),
    requestPermission: jest.fn(() =>
      Promise.resolve({ authorizationStatus: 1 }),
    ),
    setNotificationCategories: jest.fn(() => Promise.resolve()),
  },
  AndroidImportance: { HIGH: 4 },
  AuthorizationStatus: {
    AUTHORIZED: 1,
    DENIED: 0,
    NOT_DETERMINED: -1,
    PROVISIONAL: 2,
  },
  EventType: { ACTION_PRESS: 1, DELIVERED: 2 },
  TriggerType: { TIMESTAMP: 0 },
}));

jest.mock('react-native-mmkv', () => {
  const stores = new Map();
  const createStore = (config = { id: 'mmkv.default' }) => {
    const id = config.id || 'mmkv.default';
    if (!stores.has(id)) {
      stores.set(id, new Map());
    }
    const map = stores.get(id);
    return {
      id,
      get length() {
        return map.size;
      },
      size: 0,
      byteSize: 0,
      isReadOnly: false,
      isEncrypted: false,
      set: (key, value) => map.set(key, value),
      getString: key => {
        const val = map.get(key);
        return typeof val === 'string' ? val : undefined;
      },
      getNumber: key => {
        const val = map.get(key);
        return typeof val === 'number' ? val : undefined;
      },
      getBoolean: key => {
        const val = map.get(key);
        return typeof val === 'boolean' ? val : undefined;
      },
      getBuffer: key => {
        const val = map.get(key);
        return val instanceof ArrayBuffer ? val : undefined;
      },
      contains: key => map.has(key),
      remove: key => map.delete(key),
      getAllKeys: () => Array.from(map.keys()),
      clearAll: () => map.clear(),
    };
  };
  return {
    createMMKV: jest.fn(createStore),
    existsMMKV: jest.fn(id => stores.has(id)),
    deleteMMKV: jest.fn(id => stores.delete(id)),
  };
});
