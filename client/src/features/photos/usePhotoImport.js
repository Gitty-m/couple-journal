import { useCallback, useEffect, useRef, useState } from 'react';
import { photoImportApi } from '../../api/photoImport.api.js';
import { photosApi } from '../../api/photos.api.js';
import { findPeople, prepareFaceRecognition, showsAnyOf } from './coupleFaces.js';
import { preparePhoto } from './preparePhoto.js';
import { stopsUploads } from './uploadErrors.js';

/** Photos prepared and uploaded at the same time. */
const UPLOAD_CONCURRENCY = 3;

const INITIAL = {
  step: 'pick',
  mode: 'auto',
  useAi: false,
  done: 0,
  total: 0,
  failed: 0,
  spaceId: null,
  uploadedIds: [],
  moments: [],
  undatedPhotoIds: [],
  aiEnabled: false,
  people: [],
  couple: [],
  created: 0,
  error: null,
};

const allPhotos = (moments) => moments.flatMap((m) => m.photos);

/** Moments to save: the ones showing the couple, or all of them when nobody was recognized. */
function withCouple(moments, people, couple) {
  if (couple.length === 0) return moments.map((m) => ({ ...m, include: true, showsCouple: null }));
  return moments.map((m) => {
    const showsCouple = showsAnyOf(people, couple, m.photoIds);
    return { ...m, include: showsCouple, showsCouple };
  });
}

/**
 * The photo import flow: pick → upload (prepare + send each photo; when the server takes no more, 'stopped' offers to go
 * on with what was uploaded) → plan (the server groups them into moments)
 * → faces (finding the couple in the browser), and either
 * - mode 'auto': who (confirm who the couple is) → saved → done, or
 * - mode 'review': review (the user edits and chooses; moments without the couple start unchecked) → save.
 * Uploaded photos stay "staged" on the server until save or cancel.
 */
export function usePhotoImport() {
  const [state, setState] = useState(INITIAL);
  const patch = (changes) => setState((s) => ({ ...s, ...changes }));

  // Each run gets a number; cancelling or leaving the page bumps it, which stops loops of an older run.
  const runRef = useRef(0);
  useEffect(() => () => void runRef.current++, []);
  const newRun = () => ++runRef.current;
  const isCurrent = (run) => runRef.current === run;

  // These three use nothing that changes between renders (the run number and setState), so the callbacks below may keep
  // the first ones they got.
  const saveMoments = async (spaceId, moments, undatedPhotoIds) => {
    const chosen = moments.filter((m) => m.include);
    const discardPhotoIds = [...moments.filter((m) => !m.include).flatMap((m) => m.photoIds), ...undatedPhotoIds];
    return photoImportApi.save(spaceId, {
      moments: chosen.map(({ title, date, place, text, mood, photoIds }) => ({
        title,
        date,
        place,
        text,
        mood,
        photoIds,
      })),
      discardPhotoIds,
    });
  };

  const autoSave = async (run, spaceId, moments, undatedPhotoIds) => {
    patch({ step: 'saving' });
    try {
      const { created } = await saveMoments(spaceId, moments, undatedPhotoIds);
      if (isCurrent(run)) patch({ step: 'done', created });
    } catch (error) {
      if (isCurrent(run)) patch({ step: 'pick', error });
    }
  };

  const planImport = async (run, photoIds, { spaceId, mode, useAi }) => {
    if (!isCurrent(run)) return;
    if (photoIds.length === 0) {
      patch({ step: 'pick', error: new Error('לא הצלחנו להעלות אף תמונה') });
      return;
    }
    patch({ step: 'plan' });
    let plan;
    try {
      plan = await photoImportApi.plan(spaceId, { photoIds, useAi });
    } catch (error) {
      // The photos stay staged and the server deletes them after a day.
      if (isCurrent(run)) patch({ step: 'pick', error });
      return;
    }
    if (!isCurrent(run)) return;

    let moments = plan.moments.map((m, i) => ({ ...m, key: i, photos: m.photoIds.map((id) => ({ id, spaceId })) }));
    const photos = allPhotos(moments);
    patch({
      step: 'faces',
      done: 0,
      total: photos.length,
      undatedPhotoIds: plan.undatedPhotoIds,
      aiEnabled: plan.aiEnabled,
    });

    let people = [];
    let couple = [];
    try {
      ({ people, guess: couple } = await findPeople(photos, (done) => isCurrent(run) && patch({ done })));
    } catch {
      // Without recognition every moment is kept; nothing else changes.
    }
    if (!isCurrent(run)) return;
    moments = withCouple(moments, people, couple);
    patch({ moments, people, couple });

    if (mode === 'review') patch({ step: 'review' });
    else if (couple.length > 0) patch({ step: 'who' });
    else await autoSave(run, spaceId, moments, plan.undatedPhotoIds);
  };

  /** `choices`: { spaceId, mode, useAi }, as picked on the first step. */
  const start = useCallback(async (files, choices) => {
    const { spaceId } = choices;
    const run = newRun();
    setState({ ...INITIAL, ...choices, step: 'upload', total: files.length });
    prepareFaceRecognition().catch(() => {});

    const photoIds = [];
    let next = 0;
    let refusal = null;
    const worker = async () => {
      while (next < files.length && !refusal && isCurrent(run)) {
        const file = files[next++];
        try {
          const { id } = await photosApi.upload(spaceId, await preparePhoto(file));
          photoIds.push(id);
        } catch (error) {
          if (stopsUploads(error)) {
            refusal = error;
            return;
          }
          setState((s) => ({ ...s, failed: s.failed + 1 }));
        }
        setState((s) => ({ ...s, done: s.done + 1 }));
      }
    };
    await Promise.all(Array.from({ length: Math.min(UPLOAD_CONCURRENCY, files.length) }, worker));
    if (!isCurrent(run)) return;
    if (!refusal) await planImport(run, photoIds, choices);
    else if (photoIds.length === 0) patch({ step: 'pick', error: refusal });
    else patch({ step: 'stopped', error: refusal, uploadedIds: photoIds });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** After the server stopped taking photos: goes on with the ones it has. */
  const goOn = useCallback(async () => {
    patch({ error: null });
    await planImport(runRef.current, state.uploadedIds, state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  /** Changes who the couple is; moments are re-chosen by who appears in them. */
  const setCouple = useCallback((couple) => {
    setState((s) => ({ ...s, couple, moments: withCouple(s.moments, s.people, couple) }));
  }, []);

  const updateMoment = useCallback((key, changes) => {
    setState((s) => ({ ...s, moments: s.moments.map((m) => (m.key === key ? { ...m, ...changes } : m)) }));
  }, []);

  /** Auto mode, after confirming who the couple is: saves their moments. */
  const build = useCallback(async () => {
    await autoSave(runRef.current, state.spaceId, state.moments, state.undatedPhotoIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  /** Review mode: saves the included moments; everything else (unchecked moments, undated photos) is deleted. */
  const save = useCallback(async () => {
    const result = await saveMoments(state.spaceId, state.moments, state.undatedPhotoIds);
    setState(INITIAL);
    return result;
  }, [state]);

  /** Drops the whole import (stopping any upload or wait) and deletes the photos uploaded so far for review. */
  const cancel = useCallback(async () => {
    newRun();
    const { spaceId, moments, undatedPhotoIds } = state;
    const all = [...moments.flatMap((m) => m.photoIds), ...undatedPhotoIds];
    setState(INITIAL);
    if (all.length > 0) await photoImportApi.save(spaceId, { moments: [], discardPhotoIds: all }).catch(() => {});
  }, [state]);

  const reset = useCallback(() => {
    newRun();
    setState(INITIAL);
  }, []);

  return { ...state, start, goOn, setCouple, updateMoment, build, save, cancel, reset };
}
