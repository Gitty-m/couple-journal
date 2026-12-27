import { useCallback, useEffect, useRef, useState } from 'react';
import { photoImportApi } from '../../api/photoImport.api.js';
import { useUnsaved } from '../../hooks/useUnsaved.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { findPeople, prepareFaceRecognition, showsAnyOf } from './coupleFaces.js';
import { importUploads } from './importUploads.js';

const INITIAL = {
  step: 'pick',
  mode: 'auto',
  useAi: false,
  done: 0,
  total: 0,
  unopened: [], // names of files the browser can't open
  spaceId: null,
  uploadedIds: [],
  missing: [], // files the server doesn't have yet
  leftover: null, // { choices, photoIds }: what an earlier import uploaded and never saved
  moments: [],
  undatedPhotoIds: [], // and these in no moment: with no date,
  knownPhotoIds: [], // or in the journal already
  aiEnabled: false,
  people: [],
  couple: [],
  created: 0,
  error: null,
};

const inNoMoment = ({ undatedPhotoIds, knownPhotoIds }) => [...undatedPhotoIds, ...knownPhotoIds];
const allPhotos = (moments) => moments.flatMap((m) => m.photos);

/** Moments to save: the ones showing the couple, or all of them when nobody was recognized. */
function withCouple(moments, people, couple) {
  if (couple.length === 0) return moments.map((m) => ({ ...m, include: true, showsCouple: null }));
  return moments.map((m) => {
    const showsCouple = showsAnyOf(people, couple, m.photoIds);
    return { ...m, include: showsCouple, showsCouple };
  });
}

/** Saves the chosen moments; everything left out is deleted. */
function saveMoments(spaceId, moments, restIds) {
  const chosen = moments.filter((m) => m.include);
  const leftOut = moments.filter((m) => !m.include).flatMap((m) => m.photoIds);
  return photoImportApi.save(spaceId, {
    moments: chosen.map(({ title, date, place, text, mood, photoIds }) => ({
      title,
      date,
      place,
      text,
      mood,
      photoIds,
    })),
    discardPhotoIds: [...leftOut, ...restIds],
  });
}

/** The people in the photos and who of them the couple seems to be, or nobody when recognition fails: then nothing is left out. */
const recognize = (photos, onProgress) => findPeople(photos, onProgress).catch(() => ({ people: [], guess: [] }));

/**
 * The photo import flow: pick → upload (prepare + send each photo; when some didn't get there, 'stopped' offers to send
 * those again, or to go on with what was uploaded) → plan (the server groups them into moments)
 * → faces (finding the couple in the browser), and either
 * - mode 'auto': who (confirm who the couple is) → saved → done, or
 * - mode 'review': review (the user edits and chooses; moments without the couple start unchecked) → save.
 * Uploaded photos stay "staged" on the server until save or cancel. The device remembers which ones got there
 * (importUploads), so after a reload the import goes on from where it stopped (`leftover`).
 */
export function usePhotoImport() {
  const userId = useAuth().user.id;
  const [state, setState] = useState(INITIAL);
  // From the first upload until it's saved. A reload would stop it, and lose what was chosen in the review
  useUnsaved(state.step !== 'pick' && state.step !== 'done');
  const patch = (changes) => setState((s) => ({ ...s, ...changes }));

  // Each run gets a number; cancelling or leaving the page bumps it, which stops loops of an older run.
  const runRef = useRef(0);
  useEffect(() => () => void runRef.current++, []);
  const newRun = () => ++runRef.current;
  const isCurrent = (run) => runRef.current === run;
  const [uploads] = useState(() => importUploads(userId));

  useEffect(() => {
    const run = runRef.current;
    uploads.leftover().then((leftover) => leftover && isCurrent(run) && patch({ leftover }));
  }, [uploads]);

  // These use nothing that changes between renders (the run number, the uploads and setState), so the callbacks below may
  // keep the first ones they got.
  const finish = async (spaceId, moments, restIds) => {
    const result = await saveMoments(spaceId, moments, restIds);
    uploads.forget();
    return result;
  };

  /** Back to the start, offering to go on with the photos that are already on the server. */
  const stopWith = (run, error, photoIds, { spaceId, mode, useAi }) =>
    isCurrent(run) && patch({ step: 'pick', error, leftover: { choices: { spaceId, mode, useAi }, photoIds } });

  const autoSave = async (run, moments, restIds, choices) => {
    patch({ step: 'saving' });
    try {
      const { created } = await finish(choices.spaceId, moments, restIds);
      if (isCurrent(run)) patch({ step: 'done', created });
    } catch (error) {
      stopWith(run, error, [...moments.flatMap((m) => m.photoIds), ...restIds], choices);
    }
  };

  const planImport = async (run, photoIds, choices) => {
    const { spaceId, mode, useAi } = choices;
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
      stopWith(run, error, photoIds, choices);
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
      knownPhotoIds: plan.knownPhotoIds,
      aiEnabled: plan.aiEnabled,
    });

    const { people, guess: couple } = await recognize(photos, (done) => isCurrent(run) && patch({ done }));
    if (!isCurrent(run)) return;
    moments = withCouple(moments, people, couple);
    patch({ moments, people, couple });

    if (mode === 'review' && moments.length > 0) patch({ step: 'review' });
    else if (couple.length > 0) patch({ step: 'who' });
    else await autoSave(run, moments, inNoMoment(plan), choices);
  };

  /** Sends what the server doesn't have of `files`, and goes on to the plan once it's all there. */
  const send = async (run, files, choices) => {
    const ifCurrent = (change) => isCurrent(run) && setState(change);
    const countStored = () => ifCurrent((s) => ({ ...s, done: uploads.photoIds().length }));
    countStored();
    const { missing, error } = await uploads.send(files, choices, {
      isCurrent: () => isCurrent(run),
      onStored: countStored,
      onUnopened: (file) => ifCurrent((s) => ({ ...s, unopened: [...s.unopened, file.name] })),
    });
    if (!isCurrent(run)) return;
    if (missing.length > 0) patch({ step: 'stopped', error, uploadedIds: uploads.photoIds(), missing });
    else await planImport(run, uploads.photoIds(), choices);
  };

  /** `choices`: { spaceId, mode, useAi }, as picked on the first step. */
  const start = useCallback(async (files, choices) => {
    const run = newRun();
    setState({ ...INITIAL, ...choices, step: 'upload', total: files.length });
    prepareFaceRecognition().catch(() => {});
    await uploads.begin(files, choices);
    if (isCurrent(run)) await send(run, files, choices);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Sends again only what didn't get there. */
  const retry = useCallback(async () => {
    const { missing, spaceId, mode, useAi } = state;
    patch({ step: 'upload', error: null, missing: [] });
    await send(newRun(), missing, { spaceId, mode, useAi });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  /** Goes on with the photos the server has, without the rest. */
  const goOn = useCallback(async () => {
    patch({ error: null });
    await planImport(newRun(), state.uploadedIds, state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  /** The same for an earlier import that was cut off. */
  const goOnWithLeftover = useCallback(async () => {
    const { choices, photoIds } = state.leftover;
    const run = newRun();
    setState({ ...INITIAL, ...choices, total: photoIds.length });
    await planImport(run, photoIds, choices);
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
    await autoSave(runRef.current, state.moments, inNoMoment(state), state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  /** Review mode: saves the included moments; everything else (unchecked moments, photos in none) is deleted. */
  const save = useCallback(async () => {
    const result = await finish(state.spaceId, state.moments, inNoMoment(state));
    setState(INITIAL);
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  /** Drops the whole import (stopping any upload or wait) and deletes the photos uploaded so far for review. */
  const cancel = useCallback(async () => {
    newRun();
    const { spaceId, moments, uploadedIds, leftover } = state;
    const planned = [...moments.flatMap((m) => m.photoIds), ...inNoMoment(state)];
    const all = [...new Set([...planned, ...uploadedIds, ...(leftover?.photoIds ?? [])])];
    setState(INITIAL);
    uploads.forget();
    if (all.length > 0)
      await photoImportApi
        .save(spaceId ?? leftover.choices.spaceId, { moments: [], discardPhotoIds: all })
        .catch(() => {});
  }, [state, uploads]);

  const reset = useCallback(() => {
    newRun();
    setState(INITIAL);
  }, []);

  return { ...state, start, retry, goOn, goOnWithLeftover, setCouple, updateMoment, build, save, cancel, reset };
}
