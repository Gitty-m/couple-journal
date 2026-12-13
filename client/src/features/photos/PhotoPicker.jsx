import { useRef, useState } from 'react';
import { useSpace } from '../../context/SpaceContext.jsx';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import ShareWithCoupleField from '../spaces/ShareWithCoupleField.jsx';

/** Matches the server's MAX_IMPORT_PHOTOS. */
const MAX_PHOTOS = 1000;

const MODE_OPTIONS = [
  { value: 'auto', label: 'לבנות לבד' },
  { value: 'review', label: 'אני אבחר ואתקן' },
];

const isImage = (file) => file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name);

/** First step of the import: explains it, and lets the user choose photos on this device (or a whole folder on a computer). */
export default function PhotoPicker({ onPick, error }) {
  const { isPrivate, spaceIdForNew } = useSpace();
  const [shareWithCouple, setShareWithCouple] = useState(false);
  const [mode, setMode] = useState('auto');
  const [tooMany, setTooMany] = useState(null);
  const filesInput = useRef(null);
  const folderInput = useRef(null);

  const handleFiles = (event) => {
    const files = [...event.target.files].filter(isImage);
    event.target.value = '';
    if (files.length === 0) return;
    if (files.length > MAX_PHOTOS) {
      setTooMany(new Error(`אפשר לייבא עד ${MAX_PHOTOS} תמונות בכל פעם (נבחרו ${files.length})`));
      return;
    }
    setTooMany(null);
    onPick(files, spaceIdForNew(shareWithCouple), mode);
  };

  return (
    <div className="card import-pick">
      <span className="empty-icon import-icon">
        <Icon name="image-plus" size={26} />
      </span>
      <h2>{isPrivate ? 'היומן שלי' : 'היומן שלנו'} מתוך התמונות</h2>
      <p className="muted">
        בוחרים הרבה תמונות בבת אחת. אנחנו מזהים באילו מהן אתם מופיעים, ומסדרים אותן לפי תאריך ומקום לרגעים: ערב, יום כיף
        או טיול.
      </p>

      <ChoiceChips name="import-mode" label="איך לבנות?" options={MODE_OPTIONS} value={mode} onChange={setMode} />

      <input ref={filesInput} type="file" accept="image/*" multiple hidden onChange={handleFiles} />
      <input ref={folderInput} type="file" webkitdirectory="" multiple hidden onChange={handleFiles} />

      <button type="button" className="btn block" onClick={() => filesInput.current.click()}>
        בחירת תמונות
      </button>
      <button type="button" className="btn ghost block computer-only" onClick={() => folderInput.current.click()}>
        בחירת תיקייה שלמה
      </button>

      <ShareWithCoupleField checked={shareWithCouple} onChange={setShareWithCouple} />
      <ErrorMessage error={tooMany || error} />
    </div>
  );
}
