import { parentPort } from 'node:worker_threads';
import bcrypt from 'bcryptjs';

// One password at a time, on a thread of its own (passwords.js).
parentPort.on('message', ({ id, job, args }) => {
  try {
    parentPort.postMessage({ id, result: job === 'hash' ? bcrypt.hashSync(...args) : bcrypt.compareSync(...args) });
  } catch (err) {
    parentPort.postMessage({ id, error: err.message });
  }
});
