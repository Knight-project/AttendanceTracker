const nativewindBabel = require('nativewind/babel');

module.exports = function (api) {
  api.cache(true);
  const nwConfig = nativewindBabel();
  return {
    presets: [
      ['module:@react-native/babel-preset', { jsxImportSource: 'nativewind' }],
    ],
    plugins: (nwConfig.plugins || []).filter(
      (p) => !(typeof p === 'string' && p.includes('react-native-reanimated/plugin'))
    ),
  };
};
