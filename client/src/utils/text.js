/** "תמונה אחת" / "3 תמונות": a count with the right Hebrew form. `two`, where it has a form of its own ("שנתיים"). */
export function countLabel(count, one, many, two = null) {
  if (count === 1) return one;
  return count === 2 && two ? two : `${count} ${many}`;
}
