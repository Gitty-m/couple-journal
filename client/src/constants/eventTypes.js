/**
 * Display data for each event type. Keys must match the server's EVENT_TYPES.
 * `couple` marks dates that belong to both partners: when added in the personal journal, the form suggests sharing them.
 */
export const EVENT_TYPES = {
  anniversary: { label: 'יום נישואין', emoji: '💍', yearly: true, couple: true },
  birthday: { label: 'יום הולדת', emoji: '🎂', yearly: true, couple: true },
  met: { label: 'יום היכרות', emoji: '✨', yearly: true, couple: true },
  date: { label: 'דייט', emoji: '🍷', yearly: false },
  trip: { label: 'חופשה', emoji: '✈️', yearly: false },
  other: { label: 'אחר', emoji: '📌', yearly: false },
};

export const getEventType = (type) => EVENT_TYPES[type] ?? EVENT_TYPES.other;
