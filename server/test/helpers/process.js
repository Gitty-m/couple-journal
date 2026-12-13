import { execFile, spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const SERVER_ROOT = fileURLToPath(new URL('../../', import.meta.url));

/**
 * Runs one of the server's own files as a separate process, the way npm does. `env` goes over this process's
 * environment, which startApp() has already pointed at the temporary folder: call it first.
 */
export const runScript = (file, env = {}, args = []) =>
  promisify(execFile)(process.execPath, [file, ...args], { cwd: SERVER_ROOT, env: { ...process.env, ...env } });

async function freePort() {
  const probe = createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

/** Starts src/server.js itself, as `npm start` does, and waits until it answers. */
export async function startServerProcess(env) {
  const port = await freePort();
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: SERVER_ROOT,
    env: { ...process.env, ...env, PORT: String(port) },
  });
  let output = '';
  await new Promise((resolve, reject) => {
    const read = (chunk) => {
      output += chunk;
      if (output.includes('Server running')) resolve();
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('error', reject);
    child.on('exit', (code) => reject(new Error(`The server stopped (${code}): ${output}`)));
  });

  return {
    baseUrl: `http://127.0.0.1:${port}/api`,
    output: () => output,
    async stop() {
      const stopped = new Promise((resolve) => child.once('exit', resolve));
      child.kill();
      await stopped;
    },
  };
}
