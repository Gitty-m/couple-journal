import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config/index.js';

/** The app's page as it was built. Vite names every file in it by its content, so another page is another version. */
async function read() {
  const html = await fs.readFile(path.join(config.client.dist, 'index.html'), 'utf8');
  return { html, version: createHash('sha256').update(html).digest('hex').slice(0, 12) };
}

export const clientPageService = {
  read,

  /** The version of the app a browser would get now, or null when this server doesn't serve it (development). */
  async version() {
    if (!config.client.served) return null;
    return (await read()).version;
  },
};
