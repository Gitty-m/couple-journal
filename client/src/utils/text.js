/** "תמונה אחת" / "3 תמונות": a count with the right Hebrew form. */
export function countLabel(count, one, many) {
  return count === 1 ? one : `${count} ${many}`;
}

/** "א, ב וג": a list in a sentence. Empty items (a condition that isn't met) are left out. */
export function listed(items) {
  const shown = items.filter(Boolean);
  return shown.length < 2 ? (shown[0] ?? '') : `${shown.slice(0, -1).join(', ')} ו${shown.at(-1)}`;
}
