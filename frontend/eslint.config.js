const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['archive/', '.expo/', 'dist/', 'web-build/', 'android/', 'ios/', 'expo-env.d.ts']),
  expoConfig,
]);
