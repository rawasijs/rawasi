// jest-expo runs tests as on a phone. With pnpm every package sits under node_modules/.pnpm, so the
// list of packages Babel transforms (they ship untranspiled code) lets `.pnpm/` through first.
const transformed = [
  '\\.pnpm',
  '(jest-)?react-native',
  '@react-native(-community)?',
  'expo(nent)?',
  '@expo(nent)?',
  '@expo-google-fonts',
  'expo-router',
  'react-native-svg',
  // What its `react-native-svg/css` reads styles with: ES modules alone.
  ...['css-(select|what)', 'dom(handler|utils|elementtype|-serializer)', 'entities'],
  ...['nth-check', 'boolbase'],
  '@rawasi',
  '@formatjs',
  'i18next',
  'react-i18next',
  'zustand',
];

module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  testPathIgnorePatterns: ['/node_modules/', '/dist/', '/.expo/'],
  transformIgnorePatterns: [`node_modules/(?!(${transformed.join('|')}))`],
  // A screen's first render loads much of React Native: on a busy CI runner that alone can pass
  // jest's 5 s default, though the same test takes a fraction of it on a laptop.
  testTimeout: 20_000,
};
