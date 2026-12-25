import { useEffect } from 'react';

/**
 * A soft light behind the links of the element of `ref` (its `.side-glide`): it glides to whichever link the pointer
 * or the keyboard is on, and back to the page that is open. Its color follows the link's area.
 */
export function useGlide(ref, pathname) {
  useEffect(() => {
    const holder = ref.current;
    const glide = holder?.querySelector('.side-glide');
    if (!glide) return undefined;

    const show = (link, hover) => {
      if (!link) {
        glide.classList.remove('on');
        return;
      }
      const box = holder.getBoundingClientRect();
      const at = link.getBoundingClientRect();
      glide.style.setProperty('--glide-x', `${at.left - box.left}px`);
      glide.style.setProperty('--glide-y', `${at.top - box.top + holder.scrollTop}px`);
      glide.style.setProperty('--glide-w', `${at.width}px`);
      glide.style.setProperty('--glide-h', `${at.height}px`);
      glide.classList.add('on');
      glide.classList.toggle('is-hover', hover && !link.classList.contains('on'));
      glide.classList.toggle('community', Boolean(link.closest('.side-area.community')) && !hover);
    };
    const links = 'nav a, .side-foot a';
    const open = () => holder.querySelector('a.on:is(nav a, .side-foot a)');
    const rest = () => show(open(), false);
    const follow = (e) => {
      const link = e.target.closest?.(links);
      if (link && holder.contains(link)) show(link, true);
    };

    rest();
    holder.addEventListener('pointerover', follow);
    holder.addEventListener('focusin', follow);
    holder.addEventListener('pointerleave', rest);
    holder.addEventListener('focusout', rest);
    window.addEventListener('resize', rest);
    return () => {
      holder.removeEventListener('pointerover', follow);
      holder.removeEventListener('focusin', follow);
      holder.removeEventListener('pointerleave', rest);
      holder.removeEventListener('focusout', rest);
      window.removeEventListener('resize', rest);
    };
  }, [ref, pathname]);
}
