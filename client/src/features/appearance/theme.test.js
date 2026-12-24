import { expect, test } from 'vitest';
import { resolveTheme } from './theme.js';

test('"like the device" follows it; light and dark hold whatever the device says', () => {
  expect(resolveTheme('system', true)).toBe('dark');
  expect(resolveTheme('system', false)).toBe('light');
  expect(resolveTheme('light', true)).toBe('light');
  expect(resolveTheme('dark', false)).toBe('dark');
});
