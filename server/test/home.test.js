import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'dotenv';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { prepareRelease, prepareSettings } from '../scripts/homeRelease.js';

// Running the journal from the owner's computer (`npm run home`), always on temporary folders.
const SECRET = 'a-real-secret-made-only-for-this-test';
const SERVER = fileURLToPath(new URL('../src/server.js', import.meta.url));

let dir;
beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'zugi-home-'));
});
afterEach(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

describe('the settings file', () => {
  const write = (text, name = '.env') => fs.writeFile(path.join(dir, name), text);
  const read = () => fs.readFile(path.join(dir, '.env'), 'utf8');

  test('a real secret stays, and the file is not touched', async () => {
    const text = `PORT=4001\nJWT_SECRET=${SECRET}\n`;
    await write(text);
    const { settings, secretCreated } = await prepareSettings(dir);
    expect(secretCreated).toBe(false);
    expect(settings.PORT).toBe('4001');
    expect(await read()).toBe(text);
  });

  test.each([
    ['the public example', 'JWT_SECRET=change-me-to-a-long-random-string'],
    ['an empty one', 'JWT_SECRET='],
  ])('%s is replaced by a random secret, and the rest stays', async (_name, line) => {
    await write(`# הערה\r\nPORT=4001\r\n${line}\r\nGEOCODING=off\r\n`);
    const { settings, secretCreated } = await prepareSettings(dir);
    expect(secretCreated).toBe(true);
    expect(settings.JWT_SECRET.length).toBeGreaterThanOrEqual(60);
    expect(await read()).toBe(`# הערה\r\nPORT=4001\r\nJWT_SECRET=${settings.JWT_SECRET}\r\nGEOCODING=off\r\n`);
    // The next start keeps it, so nobody is signed out again.
    expect((await prepareSettings(dir)).settings.JWT_SECRET).toBe(settings.JWT_SECRET);
  });

  test('without a file, one is made from the example', async () => {
    await write('PORT=4000\n', '.env.example');
    const { settings } = await prepareSettings(dir);
    expect(parse(await read())).toEqual({ PORT: '4000', JWT_SECRET: settings.JWT_SECRET });
  });
});

describe('the version that runs', () => {
  const git = (...args) =>
    execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const commit = async (text) => {
    await fs.writeFile(path.join(dir, 'app.txt'), text);
    git('add', 'app.txt');
    git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '-m', text);
  };
  const appIn = (release) => fs.readFile(path.join(release.dir, 'app.txt'), 'utf8');
  const build = async () => {};

  beforeEach(async () => {
    git('init', '-b', 'main');
    await fs.writeFile(path.join(dir, '.gitignore'), 'home-build/\n');
    await commit('first');
  });

  test('is what was committed, without work in progress, which stays as it was', async () => {
    await fs.writeFile(path.join(dir, 'app.txt'), 'staged');
    git('add', 'app.txt');
    await fs.writeFile(path.join(dir, 'app.txt'), 'half done');
    const before = git('status', '--porcelain');

    const release = await prepareRelease(dir, { build });
    expect(await appIn(release)).toBe('first');
    expect(git('status', '--porcelain')).toBe(before);
    expect(await fs.readFile(path.join(dir, 'app.txt'), 'utf8')).toBe('half done');
  });

  test('is prepared once, and again after an update, which replaces it', async () => {
    const first = await prepareRelease(dir, { build });
    const again = await prepareRelease(dir, { build: () => expect.unreachable() });
    expect([first.isNew, again.isNew, again.dir]).toEqual([true, false, first.dir]);

    await commit('second');
    const second = await prepareRelease(dir, { build });
    expect(await appIn(second)).toBe('second');
    expect(await fs.readdir(path.join(dir, 'home-build'))).toEqual([path.basename(second.dir)]);
  });

  test('when an update can not be prepared, the last version runs, and the update is tried again', async () => {
    const fail = () => Promise.reject(new Error('build failed'));
    await expect(prepareRelease(dir, { build: fail })).rejects.toThrow('build failed');

    const first = await prepareRelease(dir, { build });
    await commit('second');
    const fallback = await prepareRelease(dir, { build: fail });
    expect(fallback.dir).toBe(first.dir);
    expect(fallback.error.message).toBe('build failed');
    expect(await appIn(await prepareRelease(dir, { build }))).toBe('second');
  });
});

describe('the log of the window', () => {
  const LOG = fileURLToPath(new URL('../scripts/homeLog.js', import.meta.url));
  /** Runs `code` in a program of its own, with the log kept as `log`. Returns { code, text }: how it ended, and the file. */
  async function run(code, during = () => {}) {
    const file = path.join(dir, 'data/home.log');
    const script = `import { keepHomeLog } from ${JSON.stringify(pathToFileURL(LOG).href)};
      const log = keepHomeLog(${JSON.stringify(file)});
      ${code}`;
    const child = spawn(process.execPath, ['--input-type=module', '-e', script], {
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    child.stdout.once('data', () => during(child));
    const exit = await new Promise((resolve) => child.once('exit', resolve));
    return { code: exit, text: await fs.readFile(file, 'utf8') };
  }

  test('an error is written with its place, and what was said on the way', async () => {
    const { code, text } = await run("console.error('the disk is slow'); throw new Error('no such table');");
    expect(code).toBe(1);
    for (const said of ['Starting', 'the disk is slow', 'Error: no such table', 'Ended with code 1'])
      expect(text).toContain(said);
  });

  test('a journal that ran and ended quietly is told from one that never had to start', async () => {
    const already = await run("log.note('Already running');");
    expect(already.code).toBe(0);
    const stopped = await run('log.running(); process.exit(0);');
    expect(stopped.code).toBe(3);
    expect(stopped.text).toContain('Ended with code 3');
  });

  test.skipIf(process.platform === 'win32')('closing the window is written too', async () => {
    const { text } = await run("log.running(); setInterval(() => {}, 1000); console.log('ready');", (child) =>
      child.kill('SIGHUP'),
    );
    expect(text).toContain('The window was closed (SIGHUP)');
  });

  test('stays small', async () => {
    await fs.mkdir(path.join(dir, 'data'));
    await fs.writeFile(path.join(dir, 'data/home.log'), 'x'.repeat(300 * 1024));
    expect((await run('')).text.length).toBeLessThan(110 * 1024);
  });
});

describe('the server in production', () => {
  let child;
  afterEach(async () => {
    if (child?.exitCode === null) {
      child.kill();
      await new Promise((resolve) => child.once('exit', resolve));
    }
  });

  const freePort = () =>
    new Promise((resolve) => {
      const probe = net.createServer().listen(0, '127.0.0.1', () => {
        const { port } = probe.address();
        probe.close(() => resolve(port));
      });
    });

  /** Runs src/server.js on its own, on an empty journal, until it listens or stops. */
  function startServer(env) {
    child = spawn(process.execPath, [SERVER], {
      cwd: dir,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        DOTENV_CONFIG_PATH: path.join(dir, 'no.env'),
        DATABASE_URL: '',
        SQLITE_STORAGE: path.join(dir, 'home.sqlite'),
        UPLOADS_DIR: path.join(dir, 'uploads'),
        BACKUP_DIR: path.join(dir, 'backups'),
        HOST: '',
        JWT_SECRET: SECRET,
        ...env,
      },
    });
    let output = '';
    return new Promise((resolve) => {
      const onData = (chunk) => {
        output += chunk;
        if (output.includes('✓ Server running')) resolve({ output, code: null });
      };
      child.stdout.on('data', onData);
      child.stderr.on('data', onData);
      child.on('exit', (code) => resolve({ output, code }));
    });
  }

  test('answers on this computer only, and its sign-in cookie travels only over https', async () => {
    const port = await freePort();
    expect((await startServer({ PORT: String(port) })).code).toBe(null);

    const response = await fetch(`http://127.0.0.1:${port}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'home@example.com', password: 'password-123' }),
    });
    expect(response.status).toBe(201);
    expect(response.headers.get('set-cookie')).toMatch(/HttpOnly; Secure; SameSite=Lax/);

    // Through any other address of this computer, which is how a phone on the same network would come.
    const others = Object.values(os.networkInterfaces())
      .flat()
      .filter((a) => a.family === 'IPv4' && !a.internal);
    const reach = ({ address }) =>
      fetch(`http://${address}:${port}/api/health`, { signal: AbortSignal.timeout(3000) }).then(
        () => address,
        () => null,
      );
    expect((await Promise.all(others.map(reach))).filter(Boolean)).toEqual([]);
  });

  test.each([
    ['no secret', ''],
    ['the public example secret', 'change-me-to-a-long-random-string'],
  ])('refuses to start with %s', async (_name, secret) => {
    const { code, output } = await startServer({ JWT_SECRET: secret });
    expect(code).not.toBe(0);
    expect(output).toContain('JWT_SECRET must be set in production');
  });

  test('says so when the port is taken, instead of claiming to run', async () => {
    const other = net.createServer();
    await new Promise((resolve) => other.listen(0, '127.0.0.1', resolve));
    const { code, output } = await startServer({ PORT: String(other.address().port) });
    await new Promise((resolve) => other.close(resolve));
    expect(code).toBe(1);
    expect(output).toContain('is already in use');
    expect(output).not.toContain('Server running');
  });
});
