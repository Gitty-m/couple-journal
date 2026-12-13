// What `npm run home` (home.js) prepares before the journal starts: a secret of its own, and a finished version to run.
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { promisify } from 'node:util';
import { parse } from 'dotenv';
import { isRealSecret } from '../src/config/jwtSecret.js';

const run = promisify(execFile);

/** Versions ready to run. Inside the project, so they find its node_modules; no dot, since sendFile refuses hidden folders. */
const RELEASES = 'home-build';
/** Written last, so a version whose preparation was cut off is never run. */
const READY = 'ready';

const exists = (file) =>
  fs.access(file).then(
    () => true,
    () => false,
  );

/** Reads the settings file. When it has no real JWT_SECRET, a random one is written there first; nothing else changes. */
export async function prepareSettings(serverDir) {
  const file = path.join(serverDir, '.env');
  const source = (await exists(file)) ? file : path.join(serverDir, '.env.example');
  const text = await fs.readFile(source, 'utf8');
  const settings = parse(text);
  if (isRealSecret(settings.JWT_SECRET)) return { settings, secretCreated: false };

  const line = `JWT_SECRET=${randomBytes(48).toString('base64url')}`;
  const existing = /^[ \t]*(?:export[ \t]+)?JWT_SECRET[ \t]*=.*$/gm;
  const updated = text.search(existing) >= 0 ? text.replace(existing, line) : `${text.trimEnd()}\n${line}\n`;
  // Written aside and then swapped in, so a power cut can't leave half a file.
  await fs.writeFile(`${file}.new`, updated);
  await fs.rename(`${file}.new`, file);
  return { settings: parse(updated), secretCreated: true };
}

async function buildClient(releaseDir) {
  const vite = createRequire(path.join(releaseDir, 'client/package.json')).resolve('vite/package.json');
  await run(process.execPath, [path.join(path.dirname(vite), 'bin/vite.js'), 'build'], {
    cwd: path.join(releaseDir, 'client'),
    env: { ...process.env, NODE_ENV: 'production' },
    maxBuffer: 10 * 1024 * 1024,
  });
}

async function readyReleases(releasesDir) {
  const names = await fs.readdir(releasesDir).catch(() => []);
  const found = await Promise.all(
    names.map(async (name) => {
      const stat = await fs.stat(path.join(releasesDir, name, READY)).catch(() => null);
      return stat && { dir: path.join(releasesDir, name), readyAt: stat.mtimeMs };
    }),
  );
  return found.filter(Boolean).sort((a, b) => b.readyAt - a.readyAt);
}

/**
 * The folder to run the journal from: a copy of what is committed on `main`, with the client built in it.
 * Work in progress in the project folder never reaches the real journal this way, and a build there doesn't swap
 * the files of a running one. A version is prepared once. If a new one can't be, the last one that worked is used.
 */
export async function prepareRelease(projectDir, { build = buildClient, branch = 'main' } = {}) {
  const git = async (args, env) =>
    (await run('git', args, { cwd: projectDir, env: { ...process.env, ...env } })).stdout.trim();

  const releasesDir = path.join(projectDir, RELEASES);
  const commit = await git(['rev-parse', '--verify', `${branch}^{commit}`]);
  const dir = path.join(releasesDir, commit.slice(0, 12));
  if (await exists(path.join(dir, READY))) return { dir, isNew: false };

  try {
    await fs.rm(dir, { recursive: true, force: true });
    await fs.mkdir(dir, { recursive: true });
    // An index of its own: the project's, with whatever is staged in it, is left alone.
    const index = { GIT_INDEX_FILE: path.join(dir, '.index') };
    await git(['read-tree', commit], index);
    await git(['checkout-index', '--all', `--prefix=${RELEASES}/${path.basename(dir)}/`], index);
    await build(dir);
    await fs.writeFile(path.join(dir, READY), '');
  } catch (error) {
    const [last] = await readyReleases(releasesDir);
    if (!last) throw error;
    return { dir: last.dir, isNew: false, error };
  }

  for (const old of await fs.readdir(releasesDir)) {
    if (old !== path.basename(dir)) {
      await fs.rm(path.join(releasesDir, old), { recursive: true, force: true }).catch(() => {});
    }
  }
  return { dir, isNew: true };
}
