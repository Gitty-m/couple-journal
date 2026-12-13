import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { memoriesApi } from '../api/memories.api.js';
import { photosApi } from '../api/photos.api.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { formatDate } from '../utils/dates.js';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Icon from '../components/common/Icon.jsx';
import { forLightbox } from '../features/photos/forLightbox.js';
import PhotoLightbox from '../features/photos/PhotoLightbox.jsx';
import PhotoCarousel from '../features/social/PhotoCarousel.jsx';
import VisibilityPicker from '../features/social/VisibilityPicker.jsx';

/** A memory in our journal, to read: its photos, then the story, and on to the next one. Editing opens from here. */
export default function MemoryViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { openDialog, dataVersion } = useAppLayout();
  const { currentSpace, itemLabel } = useSpace();
  const [zoomed, setZoomed] = useState(null);
  const {
    data: memory,
    error,
    setData: setMemory,
  } = useAsyncData(() => memoriesApi.get(currentSpace.id, id), [currentSpace.id, id], { version: dataVersion });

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
        החוויה לא נמצאה
        <br />
        <Link to="/memories" className="btn small empty-cta">
          לכל החוויות
        </Link>
      </EmptyState>
    );
  }
  if (error) return <ErrorMessage error={error} />;
  if (!memory) return <div className="card skeleton" aria-busy="true" aria-label="טוען" />;

  const { photos } = memory;
  const label = itemLabel(memory);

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
          <div className="memory-view-blank" aria-hidden="true">
            {memory.mood}
          </div>
        )}
      </div>

      <div>
        <Link to="/memories" className="back-link" onClick={backToList}>
          <Icon name="chevron-right" size={16} />
          לכל החוויות
        </Link>
        <h1>{memory.title}</h1>
        <p className="memory-view-meta">
          <span>{formatDate(memory.date)}</span>
          {memory.place && (
            <span>
              <Icon name="map-pin" size={15} />
              {memory.place}
            </span>
          )}
          {label && <span>{label}</span>}
          {photos.length > 0 && memory.mood && <span className="memory-view-mood">{memory.mood}</span>}
        </p>
        {memory.text && <p className="memory-view-text">{memory.text}</p>}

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
        </div>

        {(memory.previousId || memory.nextId) && (
          // Moving between memories replaces the page, so "back" still leads to where the reading started.
          <nav className="memory-view-nav" aria-label="מעבר בין החוויות">
            {memory.previousId && (
              <Link to={`/memories/${memory.previousId}`} rel="prev" replace state={state}>
                <Icon name="chevron-right" size={18} />
                הקודמת
              </Link>
            )}
            {memory.nextId && (
              <Link to={`/memories/${memory.nextId}`} rel="next" replace state={state}>
                הבאה
                <Icon name="chevron-left" size={18} />
              </Link>
            )}
          </nav>
        )}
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
