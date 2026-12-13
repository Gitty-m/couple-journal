import { Link, useLocation } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';

/** On to the next memory of the journal. Each replaces the page, so "back" still leads to where the reading started. */
export default function MemoryNeighbors({ memory }) {
  const { state } = useLocation();
  if (!memory.previousId && !memory.nextId) return null;
  return (
    <nav className="memory-view-nav" aria-label="מעבר בין החוויות">
      {memory.previousId && (
        <Link to={`/memories/${memory.previousId}`} rel="prev" replace state={state}>
          <Icon name="chevron-right" size={18} />
          הקודמת
        </Link>
      )}
      {memory.nextId && (
        <Link to={`/memories/${memory.nextId}`} rel="next" replace state={state}>
          הבאה
          <Icon name="chevron-left" size={18} />
        </Link>
      )}
    </nav>
  );
}
