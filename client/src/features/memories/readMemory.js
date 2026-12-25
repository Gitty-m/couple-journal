import { connection } from '../../api/connection.js';
import { memoriesApi } from '../../api/memories.api.js';

/** The memory as the journal's list has it, with its neighbours there, or null when the list isn't here either. */
async function fromList(spaceId, id) {
  const list = await memoriesApi.list(spaceId).catch(() => []);
  const index = list.findIndex((memory) => memory.id === id);
  if (index === -1) return null;
  return { ...list[index], previousId: list[index - 1]?.id ?? null, nextId: list[index + 1]?.id ?? null };
}

/**
 * One memory, to read. Without a connection, one that was never opened here isn't kept by itself, but the list it's in is
 * (public/sw.js), and holds all of it.
 */
export async function readMemory(spaceId, id) {
  const wasOffline = !connection.isOnline();
  const kept = wasOffline && (await fromList(spaceId, id));
  // Answered from what was kept: the server is still away. Otherwise it's back, and the memory itself is asked for
  if (kept && !connection.isOnline()) return kept;
  try {
    return await memoriesApi.get(spaceId, id);
  } catch (err) {
    const found = err.status === 0 && (await fromList(spaceId, id));
    if (!found) throw err;
    return found;
  }
}
