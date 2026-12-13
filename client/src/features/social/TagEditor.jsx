import { useState } from 'react';
import { tagsApi } from '../../api/tags.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import Avatar from './Avatar.jsx';
import ProfileSearch from './ProfileSearch.jsx';

const MAX_TAGS = 10;

/**
 * Who is tagged in one of our memories. New tags wait for the tagged profile's approval
 * before they show to anyone else.
 */
export default function TagEditor({ memory, onSaved }) {
  const { features } = useAuth();
  const [tags, setTags] = useState(memory.tags);
  const remove = (id) => setTags((list) => list.filter((t) => t.id !== id));
  const add = (profile) => setTags((list) => [...list, { ...profile, status: 'new' }]);

  const save = useSubmit(async () => {
    const saved = await tagsApi.setMemoryTags(
      memory.spaceId,
      memory.id,
      tags.map((t) => t.id),
    );
    onSaved(saved);
  });

  return (
    <div className="form">
      <p className="muted">תיוג מופיע רק אחרי שהפרופיל המתויג מאשר אותו. אפשר לתייג רק פרופילים ציבוריים.</p>
      {tags.length > 0 && (
        <ul className="tag-list">
          {tags.map((t) => (
            <li key={t.id} className="tag-chip">
              <Avatar profile={t} size="xs" />
              <span dir="ltr">@{t.handle}</span>
              <span className="muted">
                {t.status === 'approved' ? 'אושר' : t.status === 'pending' ? 'ממתין לאישור' : 'חדש'}
              </span>
              <button
                type="button"
                className="icon-btn"
                aria-label={`הסרת התיוג של ${t.displayName}`}
                onClick={() => remove(t.id)}
              >
                <Icon name="x" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {features.explore && tags.length < MAX_TAGS && <ProfileSearch onPick={add} excludeIds={tags.map((t) => t.id)} />}
      <ErrorMessage error={save.error} />
      <button type="button" className="btn block" disabled={save.pending} onClick={save.run}>
        {save.pending ? 'שומר...' : 'שמירה'}
      </button>
    </div>
  );
}
