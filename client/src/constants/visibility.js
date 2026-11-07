/**
 * Display data for a memory's visibility. Keys must match the server's MEMORY_VISIBILITIES.
 * `who` is said from the couple's point of view; personal journals use `whoMe`.
 */
export const MEMORY_VISIBILITY = {
  private: { icon: 'lock', label: 'פרטי', who: 'רק אנחנו', whoMe: 'רק אני' },
  link: { icon: 'link', label: 'בקישור', who: 'מי שקיבל את הקישור', whoMe: 'מי שקיבל את הקישור' },
  public: { icon: 'globe', label: 'ציבורי', who: 'כולם: בפרופיל ובפיד', whoMe: 'כולם: בפרופיל ובפיד' },
};

export const MEMORY_VISIBILITY_ORDER = ['private', 'link', 'public'];

/** Profile visibility. Keys match the server's PROFILE_VISIBILITIES. */
export const PROFILE_VISIBILITY = {
  private: { icon: 'lock', label: 'פרופיל פרטי' },
  public: { icon: 'globe', label: 'פרופיל ציבורי' },
};
