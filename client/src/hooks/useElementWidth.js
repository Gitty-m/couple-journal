import { useLayoutEffect, useRef, useState } from 'react';

/** The width an element is given, kept up to date: [ref, width]. The width is null until it's first measured. */
export function useElementWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(null);

  useLayoutEffect(() => {
    const element = ref.current;
    const measure = () => setWidth(element.offsetWidth);
    measure(); // Before anything is drawn, so the first picture is already the right one
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}
