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
};
