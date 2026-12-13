import { useState } from 'react';
import { ApiError } from '../../api/http.js';
import { startOfToday } from '../../utils/dates.js';
import { createAnswers, EXAMPLES } from './answers.js';
import { understand } from './understand.js';

const UNKNOWN = { text: 'לא הצלחתי להבין. אפשר לבקש למשל:', examples: EXAMPLES };

/**
 * The conversation, kept only while the page is open: messages of { from: 'us' | 'chat', ...answer }. `send(text)` is what the
 * user wrote, and `press(button, message)` one of the buttons under an answer.
 */
export function useChat(journal) {
  const [messages, setMessages] = useState([]);
  const [pending, setPending] = useState(false);
  const answer = createAnswers(journal);

  const say = (message) => setMessages((list) => [...list, message]);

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
    say({ from: 'us', text });
    return reply(async () => {
      const command = understand(text, startOfToday());
      // Right after a question, what is written answers it, unless it asks for something else by itself
      const follows = await last?.next?.(text, command);
      if (follows) return follows;
      return command ? answer(command) : UNKNOWN;
    });
  }

  function press(button, message) {
    setMessages((list) => list.map((m) => (m === message ? { ...m, buttons: [], ideas: [], next: null } : m)));
    say({ from: 'us', text: button.label });
    return reply(button.run);
  }

  return { messages, pending, send, press, clear: () => setMessages([]) };
}
