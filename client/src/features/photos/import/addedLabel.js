export function addedLabel(count) {
  if (count === 0) return 'לא נוספו חוויות חדשות';
  return count === 1 ? 'נוספה חוויה אחת ליומן' : `נוספו ${count} חוויות ליומן`;
}
