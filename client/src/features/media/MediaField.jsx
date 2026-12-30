import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import { countLabel } from '../../utils/text.js';
import MediaList from './MediaList.jsx';
import { MAX_MEDIA_MB } from './useMediaField.js';
import { canRecord } from './useRecorder.js';
import { LIMITS } from '../../constants/limits.js';

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** What didn't get to the server, in words: recordings, videos, or some of each. */
function failedLabel(failed) {
  const isVideo = failed.map((item) => item.kind === 'video');
  if (isVideo.every(Boolean)) return countLabel(failed.length, 'סרטון אחד לא עלה', 'סרטונים לא עלו');
  if (isVideo.some(Boolean)) return `${failed.length} הקלטות וסרטונים לא עלו`;
  return countLabel(failed.length, 'הקלטה אחת לא עלתה', 'הקלטות לא עלו');
}

/** What to know about the recordings and videos of the form: not taken, not sent, or gone from a draft. */
function MediaNotes({ field }) {
  const { failed, lost, tooLarge } = field;
  return (
    <>
      {tooLarge && (
        <p className="err" role="alert">
          {tooLarge.kind === 'video' ? 'הסרטון גדול מדי' : 'ההקלטה גדולה מדי'}: {tooLarge.megabytes}MB, ואפשר עד{' '}
          {MAX_MEDIA_MB[tooLarge.kind]}MB.
          {tooLarge.kind === 'video' && ' אפשר לקצר אותו בטלפון ולהוסיף שוב.'}
        </p>
      )}
      {failed.length > 0 && (
        <p className="err" role="alert">
          {failedLabel(failed)}: {failed[0].error?.message}.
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
  const full = field.isFull && !busy;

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
            <button type="button" className="btn small ghost" onClick={recorder.start} disabled={full}>
              <Icon name="mic" size={15} />
              הקלטה קולית
            </button>
          ))}
        <label className={`btn small ghost media-pick${busy || full ? ' disabled' : ''}`}>
          <input
            className="sr-only"
            type="file"
            accept="video/*,audio/*"
            disabled={busy || full}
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
      <p className="muted hint">
        {full
          ? `בחוויה יש כבר ${LIMITS.memoryMedia} הקלטות וסרטונים, כמה שאפשר.`
          : `סרטון עד ${MAX_MEDIA_MB.video}MB, הקלטה עד ${MAX_MEDIA_MB.audio}MB.`}
      </p>
      <MediaNotes field={field} />
      <ErrorMessage error={recorder.error} />
    </div>
  );
}
