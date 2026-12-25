// CLI: `npm run home`, or a double click on start-journal.cmd. Runs the real journal on this computer, for everyday use.
// Only this computer can reach it; Tailscale brings it to the phones.
// `--no-open` doesn't open the browser (for starting together with Windows).
import { spawn } from 'node:child_process';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { keepHomeLog } from './homeLog.js';
import { prepareRelease, prepareSettings } from './homeRelease.js';

const serverDir = fileURLToPath(new URL('..', import.meta.url));
const START_TIMEOUT_MS = 60_000;

/** 'journal', 'other' (something else answers there, e.g. `npm run dev`) or null (nobody does). */
async function whoIsOn(url) {
  try {
    const health = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(3000) });
    const page = await fetch(url, { signal: AbortSignal.timeout(3000) });
    return health.ok && page.ok ? 'journal' : 'other';
  } catch (error) {
    return error.cause?.code === 'ECONNREFUSED' ? null : 'other';
  }
}

function openInBrowser(url) {
  if (process.argv.includes('--no-open') || process.platform !== 'win32') return;
  spawn('cmd.exe', ['/c', 'start', '""', url], {
    detached: true,
    stdio: 'ignore',
    windowsVerbatimArguments: true,
  }).unref();
}

async function main(log) {
  const { settings, secretCreated } = await prepareSettings(serverDir);
  const port = Number(settings.PORT) || 4000;
  const url = `http://127.0.0.1:${port}`;
  const address = `http://localhost:${port}`;

  const running = await whoIsOn(url);
  if (running === 'journal') {
    log.note('Already running in another window');
    console.log(`The journal is already running, in another window: ${address}`);
    return openInBrowser(address);
  }
  if (running)
    throw new Error(`Port ${port} is taken by another program (maybe "npm run dev"). Close it and try again.`);

  if (secretCreated) console.log('A new secret key was saved in server/.env. Everyone signs in again, once.');
  console.log('Preparing the journal (up to a minute after an update)...');
  const release = await prepareRelease(path.dirname(path.resolve(serverDir)));
  if (release.error)
    console.error(`The new version could not be prepared, so the last one runs: ${release.error.message}`);

  // The database, the photos and server/.env are looked for from here, as with `npm start`.
  process.chdir(serverDir);
  Object.assign(process.env, { NODE_ENV: 'production', HOST: '127.0.0.1', PORT: String(port), CLIENT_DIST: '' });
  await import(pathToFileURL(path.join(release.dir, 'server/src/server.js')));

  const deadline = Date.now() + START_TIMEOUT_MS;
  while ((await whoIsOn(url)) !== 'journal') {
    if (Date.now() > deadline) throw new Error('The journal did not start in time.');
    await wait(300);
  }
  log.running();
  console.log('Keep this window open: closing it stops the journal.');
  openInBrowser(address);
}

main(keepHomeLog(path.join(serverDir, 'data/home.log'))).catch((error) => {
  console.error(`\nThe journal did not start.\n${error.message}`);
  process.exit(1);
});
