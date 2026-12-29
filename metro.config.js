const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { withNativeWind } = require('nativewind/metro');

const stubPath = path.resolve(__dirname, 'src/stubs/reanimated-stub.js');

const config = mergeConfig(getDefaultConfig(__dirname), {
  resolver: {
    resolveRequest: (context, moduleName, platform) => {
      if (
        moduleName === 'react-native-reanimated' ||
        moduleName === 'react-native-worklets' ||
        moduleName.startsWith('react-native-worklets/')
      ) {
        return { filePath: stubPath, type: 'sourceFile' };
      }
      return context.resolveRequest(context, moduleName, platform);
    },
  },
});

module.exports = withNativeWind(config, { input: './global.css' });
