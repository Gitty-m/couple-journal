import { describe, expect, test } from 'vitest';
import { WRITING_PROMPTS, otherPrompt } from './writingPrompts.js';

describe('otherPrompt', () => {
  test('never gives back the prompt already shown', () => {
    for (const current of WRITING_PROMPTS)
      for (const n of [0, 0.5, 0.999]) expect(otherPrompt(current, () => n)).not.toBe(current);
  });
  test('reaches every other prompt', () => {
    const seen = new Set();
    const others = WRITING_PROMPTS.length - 1;
    for (let i = 0; i < others; i += 1) seen.add(otherPrompt(WRITING_PROMPTS[0], () => i / others));
    expect(seen.size).toBe(others);
  });
  test('with a single prompt it stays', () => {
    expect(otherPrompt('א', () => 0, ['א'])).toBe('א');
  });
  test('each prompt is a question that is said once', () => {
    expect(new Set(WRITING_PROMPTS).size).toBe(WRITING_PROMPTS.length);
    for (const prompt of WRITING_PROMPTS) expect(prompt).toMatch(/\?$/);
  });
});
