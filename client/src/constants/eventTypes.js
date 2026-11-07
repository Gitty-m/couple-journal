/**
 * Display data for each event type. Keys must match the server's EVENT_TYPES.
 * `icon` names an Icon; the type's tone (its color) is the CSS class `tone-<type>`.
 * `couple` marks dates that belong to both partners: when added in the personal journal, the form suggests sharing them.
 */
export const EVENT_TYPES = {
  anniversary: { label: 'יום נישואין', icon: 'gem', yearly: true, couple: true },
  birthday: { label: 'יום הולדת', icon: 'cake', yearly: true, couple: true },
  met: { label: 'יום היכרות', icon: 'sparkles', yearly: true, couple: true },
  date: { label: 'דייט', icon: 'wine', yearly: false },
  trip: { label: 'חופשה', icon: 'plane', yearly: false },
  other: { label: 'אחר', icon: 'calendar', yearly: false },
};

export const getEventType = (type) => EVENT_TYPES[type] ?? EVENT_TYPES.other;

/** The CSS class that gives an event's elements its type's color. */
export const toneOf = (type) => `tone-${EVENT_TYPES[type] ? type : 'other'}`;
