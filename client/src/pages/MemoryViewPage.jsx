import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { photosApi } from '../api/photos.api.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { auroraOf } from '../features/motion/aurora.js';
import EmptyState from '../components/common/EmptyState.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import Icon from '../components/common/Icon.jsx';
import { forLightbox } from '../features/photos/forLightbox.js';
import MemoryHistory from '../features/memories/MemoryHistory.jsx';
import MemoryMeta from '../features/memories/MemoryMeta.jsx';
import MemoryNeighbors from '../features/memories/MemoryNeighbors.jsx';
import PhotoLightbox from '../features/photos/PhotoLightbox.jsx';
import MediaList from '../features/media/MediaList.jsx';
import CommentsSection from '../features/social/CommentsSection.jsx';
import BookmarkButton from '../features/activity/BookmarkButton.jsx';
import { readMemory } from '../features/memories/readMemory.js';
import { useRecordView } from '../features/activity/useRecordView.js';
import PhotoCarousel from '../features/social/PhotoCarousel.jsx';
import VisibilityPicker from '../features/social/VisibilityPicker.jsx';

/** A memory in our journal, to read: its photos, then the story, and on to the next one. Editing opens from here. */
export default function MemoryViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { openDialog, dataVersion } = useAppLayout();
  const { currentSpace, coupleSpace } = useSpace();
  const [zoomed, setZoomed] = useState(null);
  const loaded = useAsyncData(() => readMemory(currentSpace.id, id), [currentSpace.id, id], {
    version: dataVersion,
  });
  const { data: memory, error, setData: setMemory } = loaded;
  useDocumentTitle(memory?.title);

  useRecordView(memory, currentSpace.id);

  // The journal the memory was last shown in, to tell "not in this journal" from "gone".
  const shownIn = useRef(null);
  useEffect(() => {
    if (memory) shownIn.current = `${currentSpace.id}/${id}`;
  }, [memory, currentSpace.id, id]);

  if (error?.status === 404) {
    const switchedJournal = shownIn.current?.endsWith(`/${id}`) && shownIn.current !== `${currentSpace.id}/${id}`;
    if (switchedJournal) return <Navigate to="/memories" replace />;
    return (
      <EmptyState icon="image" card>
        <h1 className="empty-title">החוויה לא נמצאה</h1>
        <p>אולי היא נמחקה, או שהיא ביומן אחר.</p>
        <Link to="/memories" className="btn small empty-cta">
          לכל החוויות
        </Link>
      </EmptyState>
    );
  }
  if (!memory) return <LoadStatus of={loaded} title="החוויה לא נטענה" shape="page" asPage />;

  const { photos } = memory;

  // From the list, "back" is really back: to the same place in it.
  const backToList = (e) => {
    if (!state?.fromList) return;
    e.preventDefault();
    navigate(-1);
  };

  return (
    <article className={`memory-view${photos.length ? ' with-photos' : ''}`}>
      <div className="memory-view-media">
        {photos.length > 0 ? (
          <PhotoCarousel key={memory.id} photos={photos} photoUrl={photosApi.fileUrl} onOpen={setZoomed} />
        ) : (
          <div className={`memory-view-blank ${auroraOf(memory.id)}`} aria-hidden="true">
            {memory.mood && <span className="mood">{memory.mood}</span>}
          </div>
        )}
      </div>

      <div>
        <Link to="/memories" className="back-link" onClick={backToList}>
          <Icon name="chevron-right" size={16} />
          לכל החוויות
        </Link>
        <h1>{memory.title}</h1>
        <MemoryMeta memory={memory} />
        {memory.text && <p className="memory-view-text">{memory.text}</p>}
        <MediaList media={memory.media} />

        <div className="memory-view-actions">
          <button type="button" className="btn small ghost" onClick={() => openDialog('memory', memory)}>
            <Icon name="pencil" size={15} />
            עריכה
          </button>
          <VisibilityPicker memory={memory} onChange={(visibility) => setMemory((m) => ({ ...m, visibility }))} />
          {memory.visibility !== 'private' && (
            <Link to={`/m/${memory.id}`} className="link-btn">
              לדף המשותף
            </Link>
          )}
          <BookmarkButton memory={memory} isSaved={memory.savedByMe} />
        </div>

        {/* In the couple journal the two of them talk about it here, private or not: nobody else reads it */}
        {memory.spaceId === coupleSpace?.id && (
          <CommentsSection memoryId={memory.id} isShared={memory.visibility !== 'private'} />
        )}

        <MemoryHistory
          key={`${memory.id}/${memory.revision}`}
          memory={memory}
          onRestored={(restored) => setMemory((m) => ({ ...m, ...restored }))}
        />

        <MemoryNeighbors memory={memory} />
      </div>

      {zoomed !== null && (
        <PhotoLightbox
          photos={photos.map(forLightbox)}
          start={zoomed}
          caption={memory.title}
          onClose={() => setZoomed(null)}
        />
      )}
    </article>
  );
}
