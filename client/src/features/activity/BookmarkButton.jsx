import { useState } from 'react';
import { activityApi } from '../../api/activity.api.js';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import Icon from '../../components/common/Icon.jsx';

/** Saves a memory to the user's own list ("הפעילות שלי"), or takes it off. No one else sees that it was. */
export default function BookmarkButton({ memory, isSaved, className = 'icon-btn' }) {
  const { currentSpace } = useSpace();
  const showToast = useToast();
  // What was pressed shows at once, until the next refresh brings what the server says.
  const [pressed, setPressed] = useState(null);
  const [said, setSaid] = useState(isSaved);
  if (said !== isSaved) {
    setSaid(isSaved);
    setPressed(null);
  }
  const saved = pressed ?? isSaved;

  const toggle = async () => {
    setPressed(!saved);
    try {
      await (saved ? activityApi.unsave(memory.id) : activityApi.save(memory.id, currentSpace.id));
    } catch (err) {
      setPressed(saved);
      showToast(err.message);
    }
  };

  return (
    <button
      type="button"
      className={`${className} bookmark${saved ? ' saved' : ''}`}
      aria-pressed={saved}
      aria-label={`סימנייה: ${memory.title}`}
      title={saved ? 'הסרת הסימנייה' : 'לשמור לעצמי'}
      onClick={toggle}
    >
      <Icon name="bookmark" size={20} filled={saved} />
    </button>
  );
}
