import { useEffect } from 'react';
import { unsaved } from '../utils/unsaved.js';

/** While `active`, an update of the app waits (see UpdateBar). Forms get it with useDirtyGuard. */
export function useUnsaved(active) {
  useEffect(() => (active ? unsaved.hold() : undefined), [active]);
}
