import { useToast } from '../context/ToastContext.jsx';
import { copyText } from '../utils/copyText.js';

/** Phones open their share sheet; computers copy. */
const canUseShareSheet = () => Boolean(navigator.share) && window.matchMedia('(pointer: coarse)').matches;

/**
 * `share({ title, text, url }, copied)` sends it through the phone's share sheet, or copies it and says `copied`. When the
 * browser allows neither, it's shown, to copy by hand.
 */
export function useShare() {
  const showToast = useToast();
  return async ({ title, text, url }, copied) => {
    if (canUseShareSheet()) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return; // Changed their mind
      }
    }
    const all = [text, url].filter(Boolean).join('\n');
    if (await copyText(all)) showToast(copied);
    else window.prompt('אפשר להעתיק מכאן:', all);
  };
}
