import { useState } from 'react';
import { isSame, mergeEdits, valuesOf } from './mergeEdits.js';

/**
 * Editing something the partner may edit at the same time. `item` is what the form was opened on, `formOf(item)` its
 * values, and `fields` what they are: [{ label, keys, show(form) }]. `attached`: what it carries besides, each with a field
 * of its own (usePhotoField, useMediaField): [{ key, label, field }]. `base` is the version that is being edited.
 *
 * `save(send)` calls `send(revision)`, and answers whether it was saved. If the item changed meanwhile nothing is saved:
 * the form takes in what only they changed, keeps what we wrote, and `conflict` says the rest (EditConflict shows it).
 */
export function useConcurrentEdit({ item, formOf, fields, form, setForm, attached = [] }) {
  const [base, setBase] = useState(item);
  const [conflict, setConflict] = useState(null); // { taken: [label], clashing: [field], current }

  async function save(send) {
    try {
      await send(base.revision);
      return true;
    } catch (err) {
      if (err.details?.code !== 'edit_conflict') throw err;
      const { current } = err.details;
      const { merged, taken, clashing } = mergeEdits({
        base: formOf(base),
        mine: form,
        theirs: formOf(current),
        fields,
      });
      const renewed = attached.filter(({ key, field }) => field.takeIn(base[key], current[key]));
      // What is there is what we wrote: an earlier try was saved, and only its answer was lost
      const isThere = attached.every(({ key, field }) => field.isSaved(current[key]));
      if (renewed.length === 0 && isSame(merged, formOf(current), fields) && isThere) return true;
      setForm(merged);
      setBase(current);
      setConflict({ taken: [...taken, ...renewed].map(({ label }) => label), clashing, current });
      return false;
    }
  }

  /** For one field that both changed: what is in the journal, instead of what we wrote. */
  function takeTheirs(field) {
    setForm((now) => ({ ...now, ...valuesOf(field, formOf(conflict.current)) }));
    setConflict((now) => ({
      ...now,
      taken: [...now.taken, field.label],
      clashing: now.clashing.filter((f) => f !== field),
    }));
  }

  return { base, save, conflict: conflict && { ...conflict, theirs: formOf(conflict.current) }, takeTheirs };
}
