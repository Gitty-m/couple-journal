import { vi } from 'vitest';

// The request log writes a line per request straight to the terminal and would bury the results.
vi.mock('morgan', () => ({ default: () => (_req, _res, next) => next() }));
