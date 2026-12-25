import { useEffect, useRef, useState } from 'react';
import { useLeaveWarning } from '../../hooks/useLeaveWarning.js';
import { countLabel } from '../../utils/text.js';
import { useMediaField } from '../media/useMediaField.js';
import { useRecorder } from '../media/useRecorder.js';
import { usePhotoField } from '../photos/usePhotoField.js';

/**
 * What a memory carries besides its words, while it's written: its photos (usePhotoField), its recordings and videos
 * (useMediaField), and the voice note that is being recorded now (useRecorder). `draft` as in memoryDrafts.
 */
export function useAttachments(memory, spaceId, draft) {
  const photos = usePhotoField(memory.photos, spaceId, draft?.photos);
  const media = useMediaField(memory.media, spaceId, draft?.media);
  const recorder = useRecorder((file) => media.add(file, 'audio'));
  // A draft can't hold a recording that isn't on the server yet
  useLeaveWarning(media.uploading || media.failed.length > 0);
  const missing = photos.failed.length + media.failed.length;
  const [one, many] =
    media.failed.length > 0 ? ['קובץ אחד לא עלה', 'קבצים לא עלו'] : ['תמונה אחת לא עלתה', 'תמונות לא עלו'];

  return {
    photos,
    media,
    recorder,
    uploading: photos.uploading || media.uploading,
    changed: recorder.recording || photos.changed || media.changed,
    /** What saving now would leave out, in words, or null. */
    missing: missing > 0 ? countLabel(missing, one, many) : null,
    toSend: (isEdit) => ({ photoIds: photos.photoIds, ...media.toSend(isEdit) }),
    /** For useConcurrentEdit: what the partner may have changed too. */
    shared: [
      { key: 'photos', label: 'התמונות', field: photos },
      { key: 'media', label: 'ההקלטות והסרטונים', field: media },
    ],
    leave() {
      photos.leave();
      media.leave();
    },
  };
}

/**
 * "שמירה" while a voice note is still being recorded: the recording ends, gets to the server, and only then `submit` runs
 * (the form as it is by then). `active` meanwhile.
 */
export function useFinishRecording({ recorder, uploading }, submit) {
  const [active, setActive] = useState(false);
  const latest = useRef(submit);
  latest.current = submit;
  useEffect(() => {
    if (!active || recorder.recording || uploading) return;
    setActive(false);
    latest.current();
  }, [active, recorder.recording, uploading]);
  return {
    active,
    submit() {
      if (!recorder.recording) return submit();
      setActive(true);
      recorder.stop();
    },
  };
}
