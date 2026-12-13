import { Link } from 'react-router-dom';
import { photosApi } from '../../api/photos.api.js';
import Icon from '../../components/common/Icon.jsx';
import { formatDate } from '../../utils/dates.js';
import EventRow from '../events/EventRow.jsx';

/** One message of the conversation: what we wrote, or an answer with what it found and what can be done next. */
export default function ChatMessage({ message, disabled, onPress, onAsk, onOpen }) {
  const { from, text, events = [], memories = [], ideas = [], buttons = [], examples = [] } = message;
  if (from === 'us') return <p className="chat-bubble us">{text}</p>;
  return (
    <div className="chat-answer">
      <p className="chat-bubble">{text}</p>
      {events.map((event) => (
        <EventRow
          key={`${event.id}-${event.next}`}
          event={event}
          past={event.daysLeft < 0}
          onClick={() => onOpen(event)}
        />
      ))}
      {memories.map((memory) => (
        <Link key={memory.id} to={`/memories/${memory.id}`} className="row">
          {memory.photos?.length ? (
            <img className="today-strip-picture" src={photosApi.fileUrl(memory.photos[0], 'thumb')} alt="" />
          ) : (
            <span className="badge" aria-hidden="true">
              {memory.mood || <Icon name="heart" size={20} />}
            </span>
          )}
          <span className="body">
            <span className="title">{memory.title}</span>
            <span className="sub">{formatDate(memory.date)}</span>
          </span>
        </Link>
      ))}
      {ideas.length > 0 && (
        <div className="chat-ideas">
          {ideas.map((idea) => (
            <button
              key={idea.label}
              type="button"
              className="chat-idea"
              disabled={disabled}
              onClick={() => onPress(idea)}
            >
              {idea.label}
            </button>
          ))}
        </div>
      )}
      {buttons.length + examples.length > 0 && (
        <div className="chat-buttons">
          {buttons.map((button) => (
            <button
              key={button.label}
              type="button"
              className="chat-button"
              disabled={disabled}
              onClick={() => onPress(button)}
            >
              {button.label}
            </button>
          ))}
          {examples.map((example) => (
            <button
              key={example}
              type="button"
              className="chat-button"
              disabled={disabled}
              onClick={() => onAsk(example)}
            >
              {example}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
