/** Display data for each event type. Keys must match the server's EVENT_TYPES. */
export const EVENT_TYPES = {
  anniversary: { label: 'יום נישואין', emoji: '💍', yearly: true },
  birthday: { label: 'יום הולדת', emoji: '🎂', yearly: true },
  met: { label: 'יום היכרות', emoji: '✨', yearly: true },
  date: { label: 'דייט', emoji: '🍷', yearly: false },
  trip: { label: 'חופשה', emoji: '✈️', yearly: false },
  other: { label: 'אחר', emoji: '📌', yearly: false },
};

export const getEventType = (type) => EVENT_TYPES[type] ?? EVENT_TYPES.other;
