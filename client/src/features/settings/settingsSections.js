/** Where each part of the old long settings page is now: /settings#export opens /settings/data#export. */
export const SECTION_OF_PART = {
  export: 'data',
  backup: 'data',
  lock: 'device',
  reminders: 'device',
};

/** The address of one part, in the page that has it: partPath('export') is /settings/data#export. */
export const partPath = (part) => `/settings/${SECTION_OF_PART[part]}#${part}`;
