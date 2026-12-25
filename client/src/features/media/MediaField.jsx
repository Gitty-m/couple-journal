import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import { countLabel } from '../../utils/text.js';
import MediaList from './MediaList.jsx';
import { canRecord } from './useRecorder.js';

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** What to know about the recordings and videos of the form: on their way, not sent, or gone from a draft. */
function MediaNotes({ field }) {
  const { uploading, failed, lost } = field;
  return (
    <>
      {uploading && (
        <p className="muted hint" role="status">
          מעלה…
        </p>
      )}
      {failed.length > 0 && (
        <p className="err" role="alert">
          {countLabel(failed.length, 'הקלטה אחת לא עלתה', 'הקלטות לא עלו')}: {failed[0].error?.message}.
          {failed[0].error?.status === 0 && ' כשהחיבור יחזור ננסה שוב לבד. בינתיים כדאי להשאיר את הטופס פתוח.'}
        </p>
      )}
      {lost > 0 && (
        <p className="err" role="alert">
          {countLabel(
            lost,
            'הקלטה או סרטון אחד לא הספיקו להישמר עם הטיוטה, וצריך להוסיף אותם שוב',
            'הקלטות או סרטונים לא הספיקו להישמר עם הטיוטה, וצריך להוסיף אותם שוב',
          )}
          .
        </p>
      )}
    </>
  );
}

/**
 * In the memory form: a voice note recorded here, or a video or a recording from the device. `field` comes from
 * useMediaField and `recorder` from useRecorder, both held by the form, which waits for them when it's saved.
 */
export default function MediaField({ field, recorder }) {
  const busy = recorder.recording;

  return (
    <div className="field media-field">
      <span className="media-field-label">הקלטות וסרטונים</span>
      <MediaList media={field.items} onRemove={field.remove} onRetry={field.retry} />
      <div className="media-actions">
        {canRecord() &&
          (recorder.recording ? (
            <button type="button" className="btn small" onClick={recorder.stop}>
              <Icon name="pause" size={15} />
              עצירה ושמירה ({clock(recorder.seconds)})
            </button>
          ) : (
            <button type="button" className="btn small ghost" onClick={recorder.start}>
              <Icon name="mic" size={15} />
              הקלטה קולית
            </button>
          ))}
        <label className={`btn small ghost media-pick${busy ? ' disabled' : ''}`}>
          <input
            className="sr-only"
            type="file"
            accept="video/*,audio/*"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) field.add(file, file.type.startsWith('video') ? 'video' : 'audio');
            }}
          />
          <Icon name="video" size={15} />
          סרטון או הקלטה מהמכשיר
        </label>
      </div>
      <MediaNotes field={field} />
      <ErrorMessage error={recorder.error} />
    </div>
  );
}
