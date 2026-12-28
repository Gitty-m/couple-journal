import { Worker } from 'node:worker_threads';

/**
 * Hashing and checking passwords (bcrypt), which take a quarter of a second of pure calculation each, on purpose. On a
 * thread of their own, so that while someone signs in the server goes on answering everyone else.
 */
const ROUNDS = 12;

let worker = null;
let lastId = 0;
/** What was asked and not answered yet, by id: { resolve, reject }. */
const waiting = new Map();

function settle({ id, result, error }) {
  const asked = waiting.get(id);
  waiting.delete(id);
  if (!waiting.size) worker?.unref(); // A script or a test that is done can end
  if (error) asked?.reject(new Error(error));
  else asked?.resolve(result);
}

/** The thread stopped by itself: whoever waited gets an error, and the next one starts a new thread. */
function stopped(err) {
  worker = null;
  for (const { reject } of waiting.values()) reject(err);
  waiting.clear();
}

function start() {
  const started = new Worker(new URL('./passwordWorker.js', import.meta.url));
  started.on('message', settle);
  started.on('error', stopped);
  return started;
}

function ask(job, ...args) {
  return new Promise((resolve, reject) => {
    worker ??= start();
    worker.ref();
    lastId += 1;
    waiting.set(lastId, { resolve, reject });
    worker.postMessage({ id: lastId, job, args });
  });
}

export const hashPassword = (password) => ask('hash', password, ROUNDS);
export const matchesHash = (password, hash) => ask('compare', password, hash);
