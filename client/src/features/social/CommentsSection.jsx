import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { engagementApi } from '../../api/engagement.api.js';
import { socialApi } from '../../api/social.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSocial } from '../../context/SocialContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useKept } from '../../hooks/useKept.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { countLabel } from '../../utils/text.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import LoadStatus from '../../components/common/LoadStatus.jsx';
import Icon from '../../components/common/Icon.jsx';
import Settling from '../home/Settling.jsx';
import Avatar, { asWriter } from './Avatar.jsx';
import CommentItem from './CommentItem.jsx';

/** A thread with more replies than this starts folded. */
const REPLIES_SHOWN = 2;

/** Applies `change` to the comment with this id, whether it opens a thread or replies in one. */
const updateIn = (threads, id, change) =>
  threads.map((t) =>
    t.id === id
      ? { ...t, ...change(t) }
      : { ...t, replies: t.replies.map((r) => (r.id === id ? { ...r, ...change(r) } : r)) },
  );

/**
 * The box for writing a comment, or a reply (with ✕ and Escape to cancel). What is in it is kept on this device until
 * it's sent (`name`: what it is on).
 */
function CommentForm({ name, initial = '', placeholder, label, autoFocus = false, onSend, onCancel }) {
  const { user } = useAuth();
  const social = useSocial();
  const { value: text, set: setText, changed, forget } = useKept(`comment:${name}`, initial);
  useDirtyGuard(changed);
  const cancel =
    onCancel &&
    (() => {
      forget();
      onCancel();
    });
  const send = useSubmit(async () => {
    await onSend(text);
    setText(initial);
    forget();
  });

  return (
    <>
      <form
        className="comment-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) send.run();
        }}
      >
        <Avatar profile={asWriter(social.profile, user)} size="xs" />
        <input
          value={text}
          maxLength={500}
          autoFocus={autoFocus}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && cancel?.()}
          placeholder={placeholder}
          aria-label={label}
        />
        <button className="btn small" disabled={send.pending || !text.trim()}>
          שליחה
        </button>
        {cancel && (
          <button type="button" className="icon-btn" aria-label="ביטול התשובה" onClick={cancel}>
            <Icon name="x" size={16} />
          </button>
        )}
      </form>
      <ErrorMessage error={send.error} />
    </>
  );
}

/** A comment with its replies under it (folded when there are many) and, while answering in it, the reply box. */
function CommentThread({
  thread,
  replyingTo,
  signedIn,
  isShared,
  onLike,
  onDelete,
  onReply,
  onBlocked,
  onSendReply,
  onCancelReply,
}) {
  const [open, setOpen] = useState(thread.replies.length <= REPLIES_SHOWN);
  const props = (comment) => ({
    comment,
    betweenUs: isShared && comment.onlyUs,
    signedIn,
    onLike: () => onLike(comment),
    onDelete: () => onDelete(comment),
    onBlocked: () => onBlocked(comment.author),
    onReply: () => {
      setOpen(true);
      onReply(comment);
    },
  });

  return (
    <CommentItem {...props(thread)}>
      {thread.replies.length > 0 &&
        (open ? (
          <ul className="comment-list comment-replies">
            {thread.replies.map((reply) => (
              <CommentItem key={reply.id} {...props(reply)} />
            ))}
          </ul>
        ) : (
          <button type="button" className="replies-toggle" onClick={() => setOpen(true)}>
            הצגת {countLabel(thread.replies.length, 'תשובה אחת', 'תשובות')}
          </button>
        ))}
      {replyingTo && (
        <CommentForm
          key={replyingTo.id}
          name={replyingTo.id}
          // Answering a reply names who it answers, since the thread is one level deep.
          initial={replyingTo.id === thread.id ? '' : `@${replyingTo.author.handle} `}
          placeholder={`תשובה ל${replyingTo.author.displayName}...`}
          label="תשובה"
          autoFocus
          onSend={(text) => onSendReply(replyingTo, text)}
          onCancel={onCancelReply}
        />
      )}
    </CommentItem>
  );
}

/**
 * A memory's comments, oldest first, with their replies under them. Signed in, you comment, reply and like.
 * `isShared`: it's our memory and others see it too, so what we write now they'll see, and what we wrote before they don't.
 */
export default function CommentsSection({ memoryId, isShared = false }) {
  const social = useSocial();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const location = useLocation();
  const loaded = useAsyncData(() => socialApi.comments(memoryId, social?.spaceId), [memoryId, social?.spaceId]);
  const { data: threads, setData: setThreads } = loaded;
  // The comment being answered, and the thread it's in.
  const [replying, setReplying] = useState(null);

  const like = async (comment) => {
    if (!social) {
      navigate('/register', { state: { from: location } });
      return;
    }
    const flip = (c) => ({ likedByMe: !c.likedByMe, likeCount: c.likeCount + (c.likedByMe ? -1 : 1) });
    setThreads((list) => updateIn(list, comment.id, flip));
    try {
      await (comment.likedByMe ? engagementApi.unlikeComment : engagementApi.likeComment)(social.spaceId, comment.id);
    } catch {
      setThreads((list) => updateIn(list, comment.id, flip));
    }
  };

  const remove = async (comment) => {
    const whose = comment.writer?.isMe ? 'שלך' : `של ${comment.writer?.name || comment.author.displayName}`;
    const yes = await confirm({
      title: `למחוק את התגובה ${whose}?`,
      body: `אי אפשר יהיה להחזיר אותה.${comment.replies?.length ? ' גם התשובות אליה יימחקו.' : ''}`,
      confirmLabel: 'מחיקה',
      tone: 'danger',
    });
    if (!yes) return;
    await engagementApi.deleteComment(social.spaceId, comment.id);
    setThreads((list) =>
      list
        .filter((t) => t.id !== comment.id)
        .map((t) => ({ ...t, replies: t.replies.filter((r) => r.id !== comment.id) })),
    );
  };

  /** A profile that was blocked leaves the page with all it wrote. */
  const removeAllOf = (author) => {
    const byOthers = (c) => c.author.id !== author.id;
    setThreads((list) => list.filter(byOthers).map((t) => ({ ...t, replies: t.replies.filter(byOthers) })));
  };

  const addComment = async (text) => {
    const comment = await engagementApi.comment(social.spaceId, memoryId, text);
    if (threads) setThreads((list) => [...list, comment]);
    else loaded.reload();
  };

  const sendReply = async (threadId, to, text) => {
    const reply = await engagementApi.comment(social.spaceId, memoryId, text, to.id);
    setThreads((list) => list.map((t) => (t.id === threadId ? { ...t, replies: [...t.replies, reply] } : t)));
    setReplying(null);
  };

  const count = threads?.reduce((n, t) => n + 1 + t.replies.length, 0) ?? 0;
  // The box comes once the comments have: before, the list's loading look stands above it, and the box (ready to send
  // a kept comment) would jump up from under a finger when they arrive.
  const isFirstLoad = loaded.loading && threads === null;

  return (
    <section className="comments">
      <h2 className="section-title">תגובות {count > 0 && `(${count})`}</h2>
      <LoadStatus of={loaded} title="התגובות לא נטענו" compact />
      <Settling of={loaded} />
      {threads?.length === 0 && <p className="muted">עוד אין תגובות.</p>}
      <ul className="comment-list">
        {threads?.map((thread) => (
          <CommentThread
            key={thread.id}
            thread={thread}
            replyingTo={replying?.threadId === thread.id ? replying.to : null}
            signedIn={Boolean(social)}
            isShared={isShared}
            onLike={like}
            onDelete={remove}
            onBlocked={removeAllOf}
            onReply={(to) => setReplying({ threadId: thread.id, to })}
            onSendReply={(to, text) => sendReply(thread.id, to, text)}
            onCancelReply={() => setReplying(null)}
          />
        ))}
      </ul>

      {!isFirstLoad && social && (
        <>
          <CommentForm key={memoryId} name={memoryId} placeholder="כתבו תגובה..." label="תגובה" onSend={addComment} />
          {isShared && <p className="muted small-note">מי שרואה את החוויה יראה גם תגובה שתכתבו עכשיו.</p>}
        </>
      )}
      {!isFirstLoad && !social && (
        <p className="muted">
          <Link to="/login" state={{ from: location }}>
            התחברו
          </Link>{' '}
          כדי להגיב
        </p>
      )}
    </section>
  );
}
