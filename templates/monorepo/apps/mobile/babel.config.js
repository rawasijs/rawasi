// Expo's preset: TypeScript, JSX and the React Native transforms (also used by jest-expo).
module.exports = function (api) {
  api.cache(true);
  return { presets: ['babel-preset-expo'] };
};
