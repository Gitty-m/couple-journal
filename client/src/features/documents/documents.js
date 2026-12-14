/** The documents anyone can read, signed in or not: [address, title, icon]. Each says only what the app does today. */
export const DOCUMENTS = [
  ['/accessibility', 'הצהרת נגישות', 'eye'],
  ['/privacy-policy', 'מדיניות פרטיות', 'shield'],
  ['/terms', 'תנאי שימוש', 'book'],
];

export const titleOf = (path) => DOCUMENTS.find(([address]) => address === path)[1];
