/** Why something is reported. Keys must match the server's REPORT_REASONS. */
export const REPORT_REASONS = {
  sexual: 'תוכן מיני',
  harassment: 'פגיעה או הטרדה',
  private_info: 'פרטים אישיים של מישהו',
  spam: 'ספאם או הונאה',
  other: 'משהו אחר',
};

/** The dialog's title for each kind. Keys must match the server's REPORT_TARGETS. */
export const REPORT_TITLES = {
  memory: 'דיווח על חוויה',
  comment: 'דיווח על תגובה',
  story: 'דיווח על סטורי',
  profile: 'דיווח על פרופיל',
};
