// Expo's Metro config finds the workspace root, so packages/* (TypeScript source) bundle as is.
const { getDefaultConfig } = require('expo/metro-config');

module.exports = getDefaultConfig(__dirname);
