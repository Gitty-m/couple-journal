import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

/** Finds mistakes, and code that grew too complicated. Style is Prettier's (.prettierrc). Run with `npm run lint`. */
export default defineConfig([
  globalIgnores(['**/dist/', '**/coverage/', 'home-build/', 'server/data/', 'playwright-report/', 'test-results/']),
  js.configs.recommended,
  {
    languageOptions: { globals: globals.node },
    rules: {
      // `_req` says that an argument is there only for the ones after it, and `{ secret, ...safe }` leaves `secret` out.
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
    },
  },
  {
    // Code that grows past these is split by meaning (see .claude/skills/clean-code): raise them only for a good reason.
    files: ['client/src/**/*.{js,jsx}', 'server/src/**/*.js', 'server/scripts/**/*.js'],
    ignores: ['**/*.test.js', 'server/src/db/migrations/**'],
    rules: {
      complexity: ['error', 25],
      'max-depth': ['error', 3],
      'max-lines-per-function': ['error', { max: 140, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 5],
      'no-nested-ternary': 'error',
    },
  },
  {
    files: ['client/src/**/*.{js,jsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    // Functions given to page.evaluate() run in the browser.
    files: ['e2e/**'],
    languageOptions: { globals: globals.browser },
  },
]);
