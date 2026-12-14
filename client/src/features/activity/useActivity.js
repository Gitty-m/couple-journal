import { activityApi } from '../../api/activity.api.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { mergePages } from '../../utils/mergePages.js';

const merge = mergePages('at');

/** One of the user's own lists, a page at a time. */
export function useActivity(list, spaceId, version) {
  const loaded = useAsyncData(() => activityApi.list(list, spaceId), [list, spaceId], { version, merge });
  const { data, setData } = loaded;

  const more = useSubmit(async () => {
    const page = await activityApi.list(list, spaceId, data.nextBefore);
    setData((shown) => ({ items: [...shown.items, ...page.items], nextBefore: page.nextBefore }));
  });

  return { loaded, more };
}
