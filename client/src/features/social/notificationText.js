/** A verb in plural for a couple profile ("אהבו") and with both forms for a person ("אהב/ה"). */
const verb = (profile, couple, person) => (profile.kind === 'couple' ? couple : person);

/** "you" as the recipient: plural for the couple's profile, singular for a personal one. */
const you = (me) =>
  me?.kind === 'personal'
    ? { object: 'אותך', after: 'אחריך', about: 'עליך', of: 'שלך' }
    : { object: 'אתכם', after: 'אחריכם', about: 'עליכם', of: 'שלכם' };

/** The sentence after the actor's name, e.g. "התחילו לעקוב אחריכם". `me` is the recipient profile. */
export function notificationText(n, me) {
  const a = n.actor;
  const r = you(me);
  const title = n.memory ? `"${n.memory.title}"` : 'החוויה';
  switch (n.type) {
    case 'follow':
      return `${verb(a, 'התחילו', 'התחיל/ה')} לעקוב ${r.after}`;
    case 'like':
      return `${verb(a, 'אהבו', 'אהב/ה')} את ${title}`;
    case 'comment':
      return `${verb(a, 'הגיבו', 'הגיב/ה')} על ${title}: ${n.text ?? ''}`;
    case 'reply':
      return `${verb(a, 'השיבו', 'השיב/ה')} לתגובה ${r.of}: ${n.text ?? ''}`;
    case 'comment_like':
      return `${verb(a, 'אהבו', 'אהב/ה')} את התגובה ${r.of}: ${n.text ?? ''}`;
    case 'tag':
      return `${verb(a, 'תייגו', 'תייג/ה')} ${r.object} ${n.story ? 'בסטורי' : `ב${n.memory ? title : 'חוויה'}`}`;
    case 'recommend':
      return `${verb(a, 'המליצו', 'המליץ/ה')} ${r.about} בסטורי`;
    default:
      return '';
  }
}

/** Where tapping a notification goes: the memory it's about, or the actor's profile. */
export function notificationLink(n) {
  return n.memory ? `/m/${n.memory.id}` : `/u/${n.actor.handle}`;
}

export { verb, you };
