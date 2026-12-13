import { storiesApi } from '../../api/stories.api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { timeAgo } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import Avatar from '../social/Avatar.jsx';
import ProfileName from '../social/ProfileName.jsx';
import ReportButton from '../social/ReportButton.jsx';

/** Whose story it is and when, and what can be done: report another's, delete ours, pause, close. */
export default function StoryHead({ profile, story, paused, setPaused, onClose }) {
  const showToast = useToast();
  const confirm = useConfirm();

  const remove = async () => {
    setPaused(true);
    if (!(await confirm({ title: 'למחוק את הסטורי?', confirmLabel: 'מחיקה', tone: 'danger' }))) {
      setPaused(false);
      return;
    }
    await storiesApi.remove(story.spaceId, story.id);
    showToast('הסטורי נמחק');
    onClose();
  };

  return (
    <div className="story-head">
      <Avatar profile={profile} size="sm" />
      <div className="story-who">
        <ProfileName profile={profile} onNavigate={onClose} />
        <span className="story-time">
          {timeAgo(story.createdAt)}
          {story.visibility === 'private' && ' · רק אנחנו'}
          {story.hidden && ' · הוסתר מהקהילה בעקבות דיווח'}
        </span>
      </div>
      {!story.isMine && (
        <ReportButton
          targetType="story"
          targetId={story.id}
          profile={profile}
          className="story-icon"
          onOpenChange={setPaused}
          onBlocked={onClose}
        />
      )}
      {story.isMine && (
        <>
          <span className="story-views" title="כמה ראו (בלי לדעת מי)">
            <Icon name="eye" size={16} /> {story.viewCount}
          </span>
          <button type="button" className="story-icon" onClick={remove} aria-label="מחיקת הסטורי">
            <Icon name="trash" size={16} />
          </button>
        </>
      )}
      <button
        type="button"
        className="story-icon"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? 'המשך' : 'השהיה'}
        data-autofocus=""
      >
        <Icon name={paused ? 'play' : 'pause'} size={15} filled />
      </button>
      <button type="button" className="story-icon" onClick={onClose} aria-label="סגירה">
        <Icon name="x" size={17} />
      </button>
    </div>
  );
}
