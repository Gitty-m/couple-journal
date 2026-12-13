import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

/** Finds mistakes, not matters of style: those are Prettier's (.prettierrc). Run with `npm run lint`. */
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
