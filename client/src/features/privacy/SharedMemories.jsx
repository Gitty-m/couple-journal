import { Link } from 'react-router-dom';
import { socialApi } from '../../api/social.api.js';
import { formatDate } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import VisibilityPicker from '../social/VisibilityPicker.jsx';

/** Every memory that isn't private, each with its own switch. */
export default function SharedMemories({ spaceId, memories, onChange }) {
  if (memories.length === 0) return <p className="card privacy-empty">שום חוויה לא משותפת. הכול פרטי.</p>;
  return (
    <div className="list">
      {memories.map((m) => (
        <div key={m.id} className="row shared-row">
          {m.coverPhotoId ? (
            <img className="notification-thumb" src={socialApi.photoUrl(m.coverPhotoId)} alt="" />
          ) : (
            <span className="badge" aria-hidden="true">
              <Icon name="image" size={20} />
            </span>
          )}
          <Link to={`/m/${m.id}`} className="body">
            <span className="title">{m.title}</span>
            <span className="sub">{formatDate(m.date)}</span>
          </Link>
          <VisibilityPicker memory={{ ...m, spaceId }} onChange={onChange} />
        </div>
      ))}
    </div>
  );
}
