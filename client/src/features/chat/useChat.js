import { useState } from 'react';
import { ApiError } from '../../api/http.js';
import { startOfToday } from '../../utils/dates.js';
import { createAnswers, EXAMPLES } from './answers.js';
import { buttonFor } from './confirm.js';
import { understand } from './understand.js';
import { useFresh } from './useFresh.js';

const UNKNOWN = { text: 'לא הצלחתי להבין. אפשר לבקש למשל:', examples: EXAMPLES };

/**
 * The conversation, kept only while the page is open: messages of { from: 'us' | 'chat', ...answer }. `send(text)` is what the
 * user wrote, and `press(button, message)` one of the buttons under an answer. `isRefreshing`: the journal is being read
 * again, so what is asked now is answered once it's here: it may be about what was changed a moment ago.
 */
export function useChat(journal, { isRefreshing }) {
  const [messages, setMessages] = useState([]);
  const [pending, setPending] = useState(false);
  const fresh = useFresh(journal, isRefreshing);

  const say = (message) => setMessages((list) => [...list, message]);
  /** It was answered: what is under it can't be pressed any more. */
  const close = (message) =>
    setMessages((list) => list.map((m) => (m === message ? { ...m, buttons: [], ideas: [], next: null } : m)));

  async function reply(work) {
    setPending(true);
    try {
      const next = await work();
      if (next) say({ from: 'chat', ...next });
    } catch (err) {
      if (!(err instanceof ApiError)) console.error(err);
      say({ from: 'chat', text: err instanceof ApiError ? err.message : 'משהו השתבש. אפשר לנסות שוב.' });
    } finally {
      setPending(false);
    }
  }

  function send(text) {
    const last = messages.at(-1);
    const button = buttonFor(last, text);
    if (button) close(last);
    say({ from: 'us', text });
    if (button) return reply(button.run);
    return reply(async () => {
      const answer = createAnswers(await fresh());
      const command = understand(text, startOfToday());
      // Right after a question, what is written answers it, unless it asks for something else by itself
      const follows = await last?.next?.(text, command, answer);
      if (follows) return follows;
      return command ? answer(command) : UNKNOWN;
    });
  }

  function press(button, message) {
    close(message);
    say({ from: 'us', text: button.label });
    return reply(button.run);
  }

  return { messages, pending, send, press, clear: () => setMessages([]) };
}
