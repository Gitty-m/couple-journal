import { useState } from 'react';
import { Link } from 'react-router-dom';
import VisibilityPicker from '../social/VisibilityPicker.jsx';

/** Who sees a memory, in its form. It changes right away (it's its own action), not with "שמירה". */
export default function MemoryAudience({ memory, onLeave }) {
  const [visibility, setVisibility] = useState(memory.visibility ?? 'private');
  return (
    <div className="share-world">
      <span className="share-world-label">מי רואה את החוויה:</span>
      <VisibilityPicker memory={{ ...memory, visibility }} onChange={setVisibility} />
      {visibility !== 'private' && (
        <Link to={`/m/${memory.id}`} className="link-btn" onClick={() => onLeave()}>
          לדף החוויה
        </Link>
      )}
    </div>
  );
}
