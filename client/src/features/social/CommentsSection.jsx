import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { engagementApi } from '../../api/engagement.api.js';
import { socialApi } from '../../api/social.api.js';
import { useSocial } from '../../context/SocialContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import { timeAgo } from '../../utils/dates.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Avatar from './Avatar.jsx';
import ProfileName from './ProfileName.jsx';

/** A memory's comments, oldest first, and a box to add one (signed in). */
export default function CommentsSection({ memoryId }) {
  const social = useSocial();
  const location = useLocation();
  const [comments, setComments] = useState(null);
  const [error, setError] = useState(null);
  const [text, setText] = useState('');

  useEffect(() => {
    socialApi.comments(memoryId, social?.spaceId).then(setComments, setError);
  }, [memoryId, social?.spaceId]);

  const add = useSubmit(async () => {
    const comment = await engagementApi.comment(social.spaceId, memoryId, text);
    setComments((list) => [...list, comment]);
    setText('');
  });

  const remove = async (commentId) => {
    if (!window.confirm('למחוק את התגובה?')) return;
    await engagementApi.deleteComment(social.spaceId, commentId);
    setComments((list) => list.filter((c) => c.id !== commentId));
  };

  return (
    <section className="comments">
      <h2 className="section-title">תגובות {comments?.length > 0 && `(${comments.length})`}</h2>
      <ErrorMessage error={error} />
      {comments?.length === 0 && <p className="muted">עוד אין תגובות{social ? '. היו הראשונים!' : '.'}</p>}
      <ul className="comment-list">
        {comments?.map((c) => (
          <li key={c.id} className="comment">
            <Avatar profile={c.author} size="xs" />
            <div className="comment-body">
              <div className="comment-head">
                <ProfileName profile={c.author} />
                <span className="post-meta">{timeAgo(c.createdAt)}</span>
              </div>
              <p>{c.text}</p>
            </div>
            {c.canDelete && social && (
              <button type="button" className="icon-btn" aria-label="מחיקת התגובה" onClick={() => remove(c.id)}>
                🗑
              </button>
            )}
          </li>
        ))}
      </ul>

      {social ? (
        <form
          className="comment-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) add.run();
          }}
        >
          <Avatar profile={social.profile} size="xs" />
          <input
            value={text}
            maxLength={500}
            onChange={(e) => setText(e.target.value)}
            placeholder="כתבו תגובה..."
            aria-label="תגובה"
          />
          <button className="btn small" disabled={add.pending || !text.trim()}>
            שליחה
          </button>
        </form>
      ) : (
        <p className="muted">
          <Link to="/login" state={{ from: location }}>
            התחברו
          </Link>{' '}
          כדי להגיב
        </p>
      )}
      <ErrorMessage error={add.error} />
    </section>
  );
}
