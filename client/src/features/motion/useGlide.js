import { useEffect } from 'react';

/**
 * A soft light behind a list of links (`.side-glide` inside the element of `ref`): it glides to whichever link the
 * pointer or the keyboard is on, and back to the page that is open. Its color follows the link's area.
 */
export function useGlide(ref, pathname) {
  useEffect(() => {
    const nav = ref.current;
    const glide = nav?.querySelector('.side-glide');
    if (!glide) return undefined;

    const show = (link, hover) => {
      if (!link) {
        glide.classList.remove('on');
        return;
      }
      const top = link.getBoundingClientRect().top - nav.getBoundingClientRect().top;
      glide.style.setProperty('--glide-y', `${top}px`);
      glide.style.setProperty('--glide-h', `${link.offsetHeight}px`);
      glide.classList.add('on');
      glide.classList.toggle('is-hover', hover && !link.classList.contains('on'));
      glide.classList.toggle('community', Boolean(link.closest('.side-area.community')) && !hover);
    };
    const open = () => nav.querySelector('a.on');
    const rest = () => show(open(), false);
    const follow = (e) => {
      const link = e.target.closest?.('a');
      if (link && nav.contains(link)) show(link, true);
    };

    rest();
    nav.addEventListener('pointerover', follow);
    nav.addEventListener('focusin', follow);
    nav.addEventListener('pointerleave', rest);
    nav.addEventListener('focusout', rest);
    window.addEventListener('resize', rest);
    return () => {
      nav.removeEventListener('pointerover', follow);
      nav.removeEventListener('focusin', follow);
      nav.removeEventListener('pointerleave', rest);
      nav.removeEventListener('focusout', rest);
      window.removeEventListener('resize', rest);
    };
  }, [ref, pathname]);
}
