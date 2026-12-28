import { ownStore } from '../../utils/ownStore.js';
import { newUuid } from '../../utils/uuid.js';

/**
 * Memories that were being written and aren't in the journal yet, kept on this device only. A draft:
 * { key, savedAt, tab, spaceId, eventId, form, shareWithCouple, photos, base }.
 * - `key`: of a new memory, its `clientKey`; of an edit, the memory's id (`base.id`).
 * - `spaceId`: the journal it was written in. It is offered only there, so nothing personal slips into the couple's. A new
 *   memory for a couple journal that was disconnected meanwhile (`isGone`) is offered in its writer's own.
 * - `base`: what the form was opened on, so a partner's edit meanwhile is still noticed (useConcurrentEdit).
 * - `photos`: see usePhotoField.
 */
const PREFIX = 'draft:';
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** This tab, also after it reloads: its own draft is simply opened again, and one from elsewhere is offered. */
function tabId() {
  try {
    const id = sessionStorage.getItem('zugi_tab') ?? newUuid();
    sessionStorage.setItem('zugi_tab', id);
    return id;
  } catch {
    return null;
  }
}

export const memoryDrafts = {
  /** Answers whether it's really stored. */
  save: (userId, draft) =>
    ownStore.write(userId, PREFIX + draft.key, { ...draft, tab: tabId(), savedAt: new Date().toISOString() }),

  remove: (userId, key) => ownStore.remove(userId, PREFIX + key),

  /** Those written in this journal, last one first. Ones nobody came back to for a month are erased. */
  list(userId, spaceId, isGone = () => false) {
    const drafts = ownStore.names(userId, PREFIX).map((name) => ownStore.read(userId, name));
    const isOld = (draft) => Date.now() - new Date(draft.savedAt) > MAX_AGE_MS;
    for (const draft of drafts) if (draft && isOld(draft)) this.remove(userId, draft.key);
    return drafts
      .filter(
        (draft) => draft && !isOld(draft) && (draft.spaceId === spaceId || (!draft.base?.id && isGone(draft.spaceId))),
      )
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  },

  /**
   * How a form for `memory` starts: { key, draft, offered }. `draft` is gone on with, and `offered` is one the user may want
   * instead (`memory.draft`: it was already chosen). A form that comes with something in it (from the chat, the calendar or an event) starts with that.
   */
  startOf(userId, spaceId, memory, isGone) {
    if (memory.id) return { key: memory.id, draft: ownStore.read(userId, PREFIX + memory.id), offered: null };
    if (memory.draft) return { key: memory.draft.key, draft: memory.draft, offered: null };

    const news = this.list(userId, spaceId, isGone).filter((d) => !d.base?.id);
    const isFilled = Boolean(memory.title || memory.text || memory.date || memory.eventId);
    const tab = tabId();
    const own = news.find((d) =>
      isFilled ? memory.eventId && d.eventId === memory.eventId : !d.eventId && tab && d.tab === tab,
    );
    if (own) return { key: own.key, draft: own, offered: null };
    return { key: newUuid(), draft: null, offered: news[0] ?? null };
  },
};
