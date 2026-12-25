import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import { useHebrewCalendar } from '../../context/HebrewCalendarContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useAppLayout } from '../../hooks/useAppLayout.js';
import { useCalendarPlace } from '../calendar/useCalendarPlace.js';
import { EXAMPLES } from './answers.js';
import ChatMessage from './ChatMessage.jsx';
import { useChat } from './useChat.js';

const MAX_LENGTH = 300;

/**
 * The chat on the home page: what is written here is set in the journal, or found in it. One line when it isn't used,
 * so the calendar below stays the main thing; it opens as the conversation goes on. `isRefreshing`: the events or the
 * memories are being read again.
 */
export default function Chat({ events, memories, isRefreshing }) {
  const { currentSpace, coupleSpace, isPrivate, isSharedItem, relationshipStart } = useSpace();
  const { openDialog, refreshData } = useAppLayout();
  const { showHebrew } = useHebrewCalendar();
  const { view, show } = useCalendarPlace();
  const goTo = useNavigate();
  const { messages, pending, send, press, clear } = useChat(
    {
      spaceId: currentSpace.id,
      coupleSpace,
      isPrivate,
      isSharedItem,
      relationshipStart,
      events: events ?? [],
      memories: memories ?? [],
      showHebrew,
      openDialog,
      refreshData,
      showDay: (date) => show(view === 'year' ? 'month' : view, date),
      goTo,
    },
    { isRefreshing },
  );
  const [text, setText] = useState('');
  const log = useRef(null);
  const input = useRef(null);
  const isReady = Boolean(events && memories) && !pending;

  // The last words stay in sight, inside the conversation only: the page itself doesn't move.
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
    // The button that was pressed is gone: the keyboard goes on from the conversation
    if (document.activeElement === document.body) log.current?.focus({ preventScroll: true });
  }, [messages, pending]);

  const ask = (request) => {
    if (!isReady || !request.trim()) return;
    setText('');
    send(request.trim());
  };

  return (
    <section className="chat" aria-label="הצ׳אט של היומן">
      {messages.length > 0 && (
        <>
          <button type="button" className="icon-btn chat-close" aria-label="סגירת השיחה" onClick={clear}>
            <Icon name="x" size={18} />
          </button>
          {/* Scrolls, so the keyboard has to reach it */}
          <div ref={log} className="chat-log" role="log" aria-label="השיחה" tabIndex={0}>
            {messages.map((message, i) => (
              <ChatMessage
                key={i}
                message={message}
                disabled={!isReady}
                onPress={(button) => press(button, message)}
                onAsk={ask}
                onOpen={(event) => openDialog('event', event)}
              />
            ))}
            {pending && (
              <p className="chat-typing" aria-label="רגע...">
                <i />
                <i />
                <i />
              </p>
            )}
          </div>
        </>
      )}
      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          ask(text);
          input.current.focus({ preventScroll: true });
        }}
      >
        <Icon name="sparkles" size={20} className="chat-icon" />
        <input
          ref={input}
          aria-label="מה לעשות ביומן?"
          placeholder="מה נעשה? למשל: דייט ביום חמישי"
          maxLength={MAX_LENGTH}
          autoComplete="off"
          enterKeyHint="send"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="icon-btn chat-send" aria-label="שליחה" disabled={!isReady || !text.trim()}>
          <Icon name="send" size={18} />
        </button>
      </form>
      {!messages.length && (
        <div className="chat-buttons chat-examples">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              className="chat-button"
              disabled={!isReady}
              onClick={() => ask(example)}
            >
              {example}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
