import { useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import ShareWithCoupleField from '../spaces/ShareWithCoupleField.jsx';
import { lastAiChoice, saveAiChoice } from './aiChoice.js';
import { LIMITS } from '../../constants/limits.js';

const MAX_PHOTOS = LIMITS.importPhotos;

const MODE_OPTIONS = [
  { value: 'auto', label: 'לבנות לבד' },
  { value: 'review', label: 'אני אבחר ואתקן' },
];

const isImage = (file) => file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name);

/** First step of the import: explains it, and lets the user choose photos on this device (or a whole folder on a computer). */
export default function PhotoPicker({ onPick, error }) {
  const { aiAvailable } = useAuth();
  const { isPrivate, spaceIdForNew } = useSpace();
  const [shareWithCouple, setShareWithCouple] = useState(false);
  const [mode, setMode] = useState('auto');
  const [useAi, setUseAi] = useState(lastAiChoice);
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
    onPick(files, { spaceId: spaceIdForNew(shareWithCouple), mode, useAi: aiAvailable && useAi });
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

      {aiAvailable && (
        <div className="import-ai">
          <label className="check">
            <input
              type="checkbox"
              checked={useAi}
              aria-describedby="import-ai-note"
              onChange={(e) => {
                setUseAi(e.target.checked);
                saveAiChoice(e.target.checked);
              }}
            />
            לתת ל־AI לכתוב כותרת ותיאור לכל רגע
          </label>
          <p id="import-ai-note" className="muted">
            עד 3 תמונות מוקטנות מכל רגע יישלחו לשירות Claude של Anthropic. בלי זה, הכותרות נבנות מהמקום ומהתאריך.
          </p>
        </div>
      )}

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
