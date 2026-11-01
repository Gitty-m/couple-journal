import { Link } from 'react-router-dom';
import { memoriesApi } from '../api/memories.api.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import MemoryCard from '../features/memories/MemoryCard.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';

export default function MemoriesPage() {
  const { openDialog, dataVersion } = useAppLayout();
  const { currentSpace, isPrivate } = useSpace();
  const { data: memories, error } = useAsyncData(() => memoriesApi.list(currentSpace.id), [currentSpace.id, dataVersion]);

  return (
    <>
      <PageHeader title={isPrivate ? 'החוויות שלי' : 'החוויות שלנו'} action="+ חוויה" onAction={() => openDialog('memory')} />
      <Link to="/memories/import" className="row import-cta">
        <span className="badge">🖼️</span>
        <span className="body">
          <span className="title">בניית היומן מהתמונות</span>
          <span className="sub">מסדרים את התמונות שלכם לחוויות לפי תאריך ומקום</span>
        </span>
        <span className="chevron" aria-hidden="true">‹</span>
      </Link>
      <ErrorMessage error={error} />

      {memories?.length > 0 && (
        <div className="timeline">
          {memories.map((m) => (
            <MemoryCard key={m.id} memory={m} onClick={() => openDialog('memory', m)} />
          ))}
        </div>
      )}
      {memories?.length === 0 && (
        <EmptyState emoji="📸" card>
          כאן יתועדו הרגעים המשותפים שלכם.
          <br />
          הוסיפו את החוויה הראשונה!
        </EmptyState>
      )}
    </>
  );
}
