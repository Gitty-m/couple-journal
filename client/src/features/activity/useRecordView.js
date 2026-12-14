import { useEffect } from 'react';
import { activityApi } from '../../api/activity.api.js';
import { useAuth } from '../../context/AuthContext.jsx';

/**
 * Lists the memory whose page was opened in the user's own "צפיתי": once it's on screen, and not again when the page
 * refreshes. `memory` is empty until it loaded. If it isn't recorded, nothing is lost and nothing is said.
 */
export function useRecordView(memory, spaceId) {
  const keepViews = Boolean(useAuth().user?.keepViews);
  const id = memory?.id;
  useEffect(() => {
    if (id && spaceId && keepViews) activityApi.view(id, spaceId).catch(() => {});
  }, [id, spaceId, keepViews]);
}
