import Icon from '../../components/common/Icon.jsx';
import ProfileSearch from '../social/ProfileSearch.jsx';

/** Who is in a public story. They show on it once they approve. */
export default function StoryTagsField({ tags, onChange }) {
  return (
    <div className="field">
      <label>תיוג (מופיע אחרי שהמתויגים מאשרים)</label>
      {tags.length > 0 && (
        <ul className="tag-list">
          {tags.map((t) => (
            <li key={t.id} className="tag-chip">
              <span dir="ltr">@{t.handle}</span>
              <button
                type="button"
                className="icon-btn"
                aria-label="הסרה"
                onClick={() => onChange(tags.filter((x) => x.id !== t.id))}
              >
                <Icon name="x" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <ProfileSearch onPick={(p) => onChange([...tags, p])} excludeIds={tags.map((t) => t.id)} />
    </div>
  );
}
