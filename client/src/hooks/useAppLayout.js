import { useOutletContext } from 'react-router-dom';

/**
 * Shared actions provided by <AppLayout> to every page inside it:
 * - openDialog(kind, item?) opens the add/edit dialogs ('add' | 'event' | 'date' | 'memory' | 'idea')
 * - refreshData() tells pages their data changed (e.g. after an inline delete)
 * - dataVersion changes after every save, so pages can reload their data
 */
export function useAppLayout() {
  return useOutletContext();
}
