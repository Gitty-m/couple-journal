/** Runs `fn` over items with at most `limit` running at once, keeping the order of results. */
export async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** A gate for async work: at most `limit` calls run at once, and the rest wait their turn. */
export function createLimiter(limit) {
  let running = 0;
  const waiting = [];
  return async (fn) => {
    if (running < limit) running += 1;
    else await new Promise((resolve) => waiting.push(resolve)); // a call that finishes hands its place over
    try {
      return await fn();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running -= 1;
    }
  };
}
