import { formatDate } from '../../utils/dates.js';

export default function MemoryCard({ memory, onClick }) {
  return (
    <button type="button" className="card memory" onClick={onClick}>
      <span className="date">
        {memory.mood} {formatDate(memory.date)}
      </span>
      <span className="title">{memory.title}</span>
      {memory.text && <span className="text">{memory.text}</span>}
    </button>
  );
}
