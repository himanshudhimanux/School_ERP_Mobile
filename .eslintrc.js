/**
 * JavaScript-only lint config. The default @react-native preset pulls in TypeScript tooling,
 * which this project deliberately does not use.
 */
module.exports = {
  root: true,
  parser: '@babel/eslint-parser',
  parserOptions: { requireConfigFile: false, babelOptions: { presets: ['module:@react-native/babel-preset'] }, ecmaFeatures: { jsx: true } },
  env: { es2022: true, node: true },
  globals: { __DEV__: 'readonly', fetch: 'readonly', FormData: 'readonly' },
  plugins: ['react', 'react-hooks', 'react-native'],
  extends: ['eslint:recommended', 'plugin:react/recommended', 'plugin:react/jsx-runtime', 'plugin:react-hooks/recommended'],
  settings: { react: { version: '18.3' } },
  rules: {
    'react/prop-types': 'off',
    'react/no-unescaped-entities': 'off',
    'react-native/no-unused-styles': 'warn',
    'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
  },
  ignorePatterns: ['android/', 'node_modules/', 'jest.config.js', 'metro.config.js', 'babel.config.js', '.prettierrc.js'],
};
