import { useRef } from 'react';
import Icon from '../../components/common/Icon.jsx';
import { countLabel } from '../../utils/text.js';
import { MAX_PHOTOS } from './usePhotoField.js';

/** A memory's photos in its form: add, remove, and choose the cover. `field` comes from usePhotoField. */
export default function PhotoField({ field }) {
  const input = useRef(null);
  const { photos } = field;

  const pick = (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (files.length) field.add(files);
  };

  return (
    <div className="photo-field">
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={pick} />
      <button type="button" className="photo-drop" onClick={() => input.current.click()}>
        <Icon name="camera" size={24} />
        הוספת תמונות
      </button>

      {photos.length > 0 && (
        <ul className="photo-grid" aria-label="התמונות של החוויה">
          {photos.map((photo, i) => (
            <li key={photo.key} className={`photo-item is-${photo.status}`}>
              {photo.previewUrl && <img src={photo.previewUrl} alt="" />}
              {photo.status === 'uploading' && <span className="photo-busy" role="status" aria-label="מעלה תמונה" />}
              {photo.status === 'failed' && (
                <button type="button" className="photo-retry" onClick={() => field.retry(photo)}>
                  נכשל, לנסות שוב
                </button>
              )}
              {photo.status !== 'failed' &&
                (i === 0 ? (
                  <span className="photo-cover">שער</span>
                ) : (
                  <button
                    type="button"
                    className="photo-cover"
                    aria-label={`להפוך את תמונה ${i + 1} לשער`}
                    onClick={() => field.makeCover(photo)}
                  >
                    להפוך לשער
                  </button>
                ))}
              <button
                type="button"
                className="photo-remove"
                onClick={() => field.remove(photo)}
                aria-label={`הסרת תמונה ${i + 1}`}
              >
                <Icon name="x" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {field.lost > 0 && (
        <p className="err" role="alert">
          {countLabel(
            field.lost,
            'תמונה אחת לא הספיקה לעלות, וצריך לבחור אותה שוב',
            'תמונות לא הספיקו לעלות, וצריך לבחור אותן שוב',
          )}
          .
        </p>
      )}
      {field.failed.length > 0 && (
        <p className="err" role="alert">
          {countLabel(field.failed.length, 'תמונה אחת לא עלתה', 'תמונות לא עלו')}: {field.failed[0].error?.message}.
          {field.failed[0].error?.status === 0 && ' כשהחיבור יחזור ננסה שוב לבד.'}
        </p>
      )}
      {field.unopened > 0 && (
        <p className="muted hint" role="status">
          לא הצלחנו לפתוח {countLabel(field.unopened, 'תמונה אחת', 'תמונות')} (למשל HEIC במחשב).
        </p>
      )}
      {field.refused && (
        <p className="err" role="alert">
          {field.refused.message}. {countLabel(field.refused.count, 'תמונה אחת לא צורפה', 'תמונות לא צורפו')}.
        </p>
      )}
      {field.tooMany && (
        <p className="muted hint" role="status">
          אפשר לצרף לחוויה עד {MAX_PHOTOS} תמונות.
        </p>
      )}
    </div>
  );
}
