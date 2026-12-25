// Why the journal's window stopped, kept in a file: a window that closed took its words with it.
import fs from 'node:fs';
import path from 'node:path';

/** Kept small: past this, only the end of what was there stays. */
const MAX_BYTES = 200 * 1024;

/** Says to start-journal.cmd that a journal that was running has stopped, so its window stays open. */
export const STOPPED = 3;

/**
 * Writes to `file` when the journal starts, what it says on the way when something is wrong, and how it ended: an error,
 * the window being closed, or a plain end. (A crash of the program itself writes nothing: then start-journal.cmd adds the
 * code it ended with.) Returns `running()`, to call once people can come in: from then on any end is a stop.
 */
export function keepHomeLog(file) {
  let isRunning = false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file) && fs.statSync(file).size > MAX_BYTES)
    fs.writeFileSync(file, fs.readFileSync(file).subarray(-MAX_BYTES / 2));
  // At once, and never the reason for a stop itself
  const write = (text) => {
    try {
      fs.appendFileSync(file, text);
    } catch {
      // The disk is full, say
    }
  };
  const note = (text) => write(`${new Date().toISOString()} [${process.pid}] ${text}\n`);

  note(`Starting (Node ${process.version})`);
  const { stderr } = process;
  const toWindow = stderr.write.bind(stderr);
  stderr.write = (chunk, ...rest) => {
    write(chunk);
    return toWindow(chunk, ...rest);
  };
  process.on('uncaughtExceptionMonitor', (error, origin) => note(`${origin}: ${error?.stack ?? error}`));
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.prependListener(signal, () => {
      note(`Asked to stop (${signal})`);
      if (process.listenerCount(signal) === 1) process.exit(1); // Still preparing: no server that stops by itself
    });
  // The window is being closed. With no listener the program just ends, and with one it has to end by itself
  for (const signal of ['SIGHUP', 'SIGBREAK'])
    process.on(signal, () => {
      note(`The window was closed (${signal})`);
      process.exit(0);
    });
  process.on('exit', (code) => {
    if (isRunning && code === 0) process.exitCode = STOPPED;
    note(`Ended with code ${process.exitCode ?? code}`);
  });

  return {
    note,
    running() {
      isRunning = true;
      note('Running');
    },
  };
}
