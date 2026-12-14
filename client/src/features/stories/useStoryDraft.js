import { useEffect, useState } from 'react';
import { memoriesApi } from '../../api/memories.api.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { useDirtyGuard } from '../../hooks/useDirtyGuard.js';

const EMPTY = {
  kind: 'photo',
  text: '',
  background: 'rose',
  image: null,
  refProfile: null,
  refMemoryId: '',
  visibility: 'private',
  tags: [],
};

/**
 * A story being written. `fields` is what was chosen so far, also for the kinds that aren't shown now, `story` is how it
 * would look, and `request()` what the server gets. `memories`: those it can be about, or null until they're `loaded`.
 */
export function useStoryDraft(spaceId) {
  const [fields, setFields] = useState(EMPTY);
  const set = (changes) => setFields((f) => ({ ...f, ...changes }));
  const { kind, text, background, image, refProfile, refMemoryId, visibility } = fields;
  const tags = visibility === 'public' ? fields.tags : [];
  // Looking through the kinds of stories loses nothing; only what was put in one does.
  useDirtyGuard(Boolean(image || text.trim() || refProfile || refMemoryId || fields.tags.length));
  useEffect(() => () => image && URL.revokeObjectURL(image.url), [image]);

  const loaded = useAsyncData(
    () => (kind === 'memory' ? memoriesApi.list(spaceId) : Promise.resolve(null)),
    [kind, spaceId],
  );
  // A story belongs to this journal's profile, so it can share this journal's memories;
  // a public story only ones that are shared already (its viewers must be able to open them).
  const memories =
    loaded.data?.filter((m) => m.spaceId === spaceId && (visibility === 'private' || m.visibility !== 'private')) ??
    null;
  const refMemory = memories?.find((m) => m.id === refMemoryId);

  const chosen = { photo: image, text: text.trim(), profile: refProfile, memory: refMemory }[kind];

  const story = {
    kind,
    text,
    background,
    photoUrl: image?.url,
    refProfile,
    refMemory: refMemory && {
      id: refMemory.id,
      title: refMemory.title,
      place: refMemory.place,
      date: refMemory.date,
      coverPhotoId: refMemory.photos?.[0]?.id ?? null,
    },
    tags,
  };

  const request = () => ({
    kind,
    text,
    background,
    visibility,
    refProfileId: kind === 'profile' ? refProfile.id : undefined,
    refMemoryId: kind === 'memory' ? refMemory.id : undefined,
    tagProfileIds: tags.map((t) => t.id),
  });

  return { fields, set, loaded, memories, story, ready: Boolean(chosen), request };
}
