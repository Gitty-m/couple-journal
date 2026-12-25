import { ideasApi } from '../../api/ideas.api.js';
import { occurrencesBetween } from '../../utils/dates.js';
import { newUuid } from '../../utils/uuid.js';
import { dayName, onceSure } from './answerParts.js';

const IDEAS_AT_ONCE = 3;
const SUGGESTIONS = {
  dates: 'הנה כמה רעיונות. אפשר לבחור אחד, ונקבע מתי.',
  gifts: 'הנה כמה רעיונות למתנה. בחירה שומרת אותו ברעיונות שלכם.',
  wishes: 'הנה כמה ברכות. בחירה מעתיקה את הברכה.',
};

function shuffled(list) {
  const pool = [...list];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

/** Saving an idea, and offering some to choose from. */
export function ideaAnswers(journal, answer) {
  return { idea, suggest };

  async function idea(command) {
    const { title, category } = command;
    return onceSure(command, `לשמור ברעיונות: "${title}"?`, async () => {
      const saved = await ideasApi.create(journal.spaceId, { category, text: title, clientKey: newUuid() });
      const undo = async () => {
        await ideasApi.remove(saved.spaceId, saved.id);
        return { text: 'בוטל.' };
      };
      const schedule = () => answer({ action: 'add', title, type: 'date', date: null });
      return {
        text: `נשמר ברעיונות: "${title}".`,
        buttons: [
          ...(category === 'dates' ? [{ label: 'לקבוע תאריך', run: schedule }] : []),
          { label: 'ביטול', run: undo },
        ],
      };
    });
  }

  async function suggest({ category, date, shown = [] }) {
    const [builtIn, own] = await Promise.all([ideasApi.getSuggestions(), ideasApi.list(journal.spaceId, category)]);
    const all = [...own.map(({ text }) => text), ...builtIn[category]];
    const fresh = all.filter((text) => !shown.includes(text));
    const picked = shuffled(fresh.length ? fresh : all).slice(0, IDEAS_AT_ONCE);
    const choose = {
      dates: (text) => answer({ action: 'add', title: text, type: 'date', date }),
      gifts: (text) => idea({ title: text, category }),
      wishes: async (text) => {
        await navigator.clipboard.writeText(text);
        return { text: 'הברכה הועתקה.' };
      },
    }[category];
    const planned = date ? occurrencesBetween(journal.events, date, date) : [];
    return {
      text: planned.length
        ? `${dayName(date)} כבר קבוע: ${planned.map(({ event }) => event.title).join(', ')}. ${SUGGESTIONS[category]}`
        : SUGGESTIONS[category],
      ideas: picked.map((text) => ({ label: text, run: () => choose(text) })),
      buttons: [{ label: 'עוד רעיונות', run: () => suggest({ category, date, shown: [...shown, ...picked] }) }],
    };
  }
}
