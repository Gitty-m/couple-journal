/**
 * Display data for a memory's visibility. Keys must match the server's MEMORY_VISIBILITIES.
 * What isn't shared is named by who does see it, which depends on the journal: visibilityLabel.
 */
export const MEMORY_VISIBILITY = {
  private: { icon: 'lock', label: 'פרטי', who: 'פרטי, לא יוצא מהיומן' },
  link: { icon: 'link', label: 'בקישור', who: 'מי שקיבל את הקישור' },
  public: { icon: 'globe', label: 'ציבורי', who: 'כולם: בפרופיל ובפיד' },
};

/** "רק שנינו" in the couple's journal and "רק אני" in a personal one, for a memory that isn't shared further. */
export const visibilityLabel = (visibility, isCouple) => {
  if (visibility !== 'private') return MEMORY_VISIBILITY[visibility].label;
  return isCouple ? 'רק שנינו' : 'רק אני';
};

export const MEMORY_VISIBILITY_ORDER = ['private', 'link', 'public'];

/** Profile visibility. Keys match the server's PROFILE_VISIBILITIES. */
export const PROFILE_VISIBILITY = {
  private: { icon: 'lock', label: 'פרופיל פרטי' },
  public: { icon: 'globe', label: 'פרופיל ציבורי' },
};
