import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import MediaList from './MediaList.jsx';
import { canRecord, useRecorder } from './useRecorder.js';

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** In the memory form: a voice note recorded here, or a video or a recording from the device. */
export default function MediaField({ field }) {
  const recorder = useRecorder((file) => field.add(file, 'audio'));
  const busy = field.uploading || recorder.recording;

  return (
    <div className="field media-field">
      <span className="media-field-label">הקלטות וסרטונים</span>
      <MediaList media={field.items} onRemove={field.remove} />
      <div className="media-actions">
        {canRecord() &&
          (recorder.recording ? (
            <button type="button" className="btn small" onClick={recorder.stop}>
              <Icon name="pause" size={15} />
              עצירה ושמירה ({clock(recorder.seconds)})
            </button>
          ) : (
            <button type="button" className="btn small ghost" disabled={busy} onClick={recorder.start}>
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
      {field.uploading && <p className="muted hint">מעלה…</p>}
      <ErrorMessage error={field.error || recorder.error} />
    </div>
  );
}
