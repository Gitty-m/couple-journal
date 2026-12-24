import { useState } from 'react';
import { Link } from 'react-router-dom';
import { socialApi } from '../../api/social.api.js';
import { tagsApi } from '../../api/tags.api.js';
import { useSocial } from '../../context/SocialContext.jsx';
import { timeAgo } from '../../utils/dates.js';
import Avatar from './Avatar.jsx';
import { verb, you } from './notificationText.js';

/** In a story, or in a memory: by its title, unless it turned private since and comes without one. */
function whereTagged(request) {
  if (request.subjectType === 'story') return 'בסטורי';
  return request.memory ? `ב"${request.memory.title}"` : 'בחוויה';
}

/** A tag waiting for our approval. Until approved it shows nowhere; declining keeps it that way. */
export default function TagRequestCard({ request, onAnswered }) {
  const social = useSocial();
  const [pending, setPending] = useState(false);
  const by = request.taggedBy;
  const where = whereTagged(request);

  const answer = async (approve) => {
    setPending(true);
    try {
      await (approve ? tagsApi.approve : tagsApi.decline)(social.spaceId, request.id);
      onAnswered(request.id, approve);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="card tag-request">
      <div className="tag-request-top">
        <Avatar profile={by} size="sm" />
        <p>
          <b>{by.displayName}</b> {verb(by, 'תייגו', 'תייג/ה')} {you(social.profile).object} {where}
          <span className="post-meta"> · {timeAgo(request.createdAt)}</span>
        </p>
        {request.memory?.coverPhotoId && (
          <Link to={`/m/${request.memory.id}`}>
            <img className="notification-thumb" src={socialApi.photoUrl(request.memory.coverPhotoId)} alt="" />
          </Link>
        )}
      </div>
      <div className="tag-request-actions">
        <button type="button" className="btn small" disabled={pending} onClick={() => answer(true)}>
          אישור התיוג
        </button>
        <button type="button" className="btn ghost small" disabled={pending} onClick={() => answer(false)}>
          לא, תודה
        </button>
      </div>
    </div>
  );
}
