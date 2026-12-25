const trimmed = (value) => (typeof value === 'string' ? value.trim() : value); // As the server stores it

/**
 * What to do with a form whose item was saved by someone else since it was opened. `base`: the item when the form opened,
 * `mine`: the form now, `theirs`: the item as it is in the journal now, all three as the form's values.
 * `fields`: [{ label, keys }], where the keys of one field only make sense together (an event's date and how it returns).
 *
 * A field only they changed is taken from them (`taken`), one only we changed stays ours, and one both changed differently
 * stays ours and is listed in `clashing`, for the user to decide.
 */
export function mergeEdits({ base, mine, theirs, fields }) {
  const merged = { ...mine };
  const taken = [];
  const clashing = [];
  for (const field of fields) {
    const same = (one, other) => isSame(one, other, [field]);
    if (same(base, theirs) || same(mine, theirs)) continue;
    if (same(base, mine)) {
      Object.assign(merged, valuesOf(field, theirs));
      taken.push(field);
    } else {
      clashing.push(field);
    }
  }
  return { merged, taken, clashing };
}

/** Whether two forms say the same in these fields. */
export const isSame = (one, other, fields) =>
  fields.every(({ keys }) => keys.every((key) => trimmed(one[key]) === trimmed(other[key])));

/** The values of one field, out of a whole form. */
export const valuesOf = ({ keys }, form) => Object.fromEntries(keys.map((key) => [key, form[key]]));

/**
 * The same for photos, or recordings and videos: what either side added is in, and what either side removed is out. The order is ours, with theirs
 * at the end, unless we changed nothing (`touched`).
 */
export function mergeAttached({ base, mine, theirs, touched }) {
  if (!touched) return theirs;
  const has = (list, { id }) => list.some((item) => item.id === id);
  return [
    ...mine.filter((item) => !has(base, item) || has(theirs, item)),
    ...theirs.filter((item) => !has(base, item) && !has(mine, item)),
  ];
}
