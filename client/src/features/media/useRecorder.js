import { useEffect, useRef, useState } from 'react';
import { useLeaveWarning } from '../../hooks/useLeaveWarning.js';

/** A voice note is this long at most; the recording stops by itself. */
export const MAX_RECORDING_SECONDS = 5 * 60;

/** The first kind of recording this browser can make: WebM in most, MP4 on iPhones. */
const typeOf = () =>
  ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => window.MediaRecorder?.isTypeSupported?.(type));

export const canRecord = () =>
  typeof window !== 'undefined' && Boolean(window.MediaRecorder && navigator.mediaDevices?.getUserMedia);

/**
 * Records the microphone. `start()` asks the browser (it shows its own question the first time); `stop()` ends it,
 * and `onDone(file)` gets the recording. While it runs, `seconds` counts up, and leaving the page asks first.
 */
export function useRecorder(onDone) {
  const [seconds, setSeconds] = useState(null);
  const [error, setError] = useState(null);
  const recorder = useRef(null);
  const asking = useRef(false); // the browser's own question about the microphone is open
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => () => recorder.current?.stream.getTracks().forEach((track) => track.stop()), []);

  useEffect(() => {
    if (seconds === null) return undefined;
    if (seconds >= MAX_RECORDING_SECONDS) recorder.current?.stop();
    const timer = setTimeout(() => setSeconds((s) => (s === null ? s : s + 1)), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  useLeaveWarning(seconds !== null);

  const start = async () => {
    if (asking.current || recorder.current) return;
    asking.current = true;
    setError(null);
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError(new Error('אין גישה למיקרופון. אפשר להתיר אותה בהגדרות של הדפדפן'));
      return;
    } finally {
      asking.current = false;
    }
    const type = typeOf();
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks = [];
    rec.ondataavailable = (event) => event.data.size && chunks.push(event.data);
    rec.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      recorder.current = null;
      setSeconds(null);
      const mime = rec.mimeType || type || 'audio/webm';
      const ending = mime.includes('mp4') ? 'm4a' : 'webm';
      done.current(new File(chunks, `voice.${ending}`, { type: mime }));
    };
    recorder.current = rec;
    rec.start();
    setSeconds(0);
  };

  return { start, stop: () => recorder.current?.stop(), seconds, recording: seconds !== null, error };
}
