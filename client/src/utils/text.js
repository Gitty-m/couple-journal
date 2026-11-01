/** "תמונה אחת" / "3 תמונות": a count with the right Hebrew form. */
export function countLabel(count, one, many) {
  return count === 1 ? one : `${count} ${many}`;
}
