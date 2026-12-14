/** Copies, and answers whether it worked: browsers refuse on plain http, or without a press. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
