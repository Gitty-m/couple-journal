import { memoriesApi } from '../api/memories.api.js';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import MemoryCard from '../features/memories/MemoryCard.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';

export default function MemoriesPage() {
  const { openDialog, dataVersion } = useAppLayout();
  const { data: memories, error } = useAsyncData(() => memoriesApi.list(), [dataVersion]);

  return (
    <>
      <PageHeader title="החוויות שלנו" action="+ חוויה" onAction={() => openDialog('memory')} />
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
