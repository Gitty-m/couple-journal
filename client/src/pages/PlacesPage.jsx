import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { memoriesApi } from '../api/memories.api.js';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { placeOf } from '../features/places/journey.js';

// The globe, with its map of the world, is fetched only by whoever comes here.
const Journey = lazy(() => import('../features/places/Journey.jsx'));

/** "מקומות שביקרתם": everywhere the memories' photos were taken, on a globe the couple has ploughed. */
export default function PlacesPage() {
  const { dataVersion } = useAppLayout();
  const { currentSpace } = useSpace();
  const { data: memories, error } = useAsyncData(() => memoriesApi.list(currentSpace.id), [currentSpace.id], {
    version: dataVersion,
  });

  return (
    <>
      <PageHeader title="מקומות שביקרתם" backTo="/more" />
      <ErrorMessage error={error} />
      {memories?.some(placeOf) && (
        <Suspense fallback={<div className="globe" />}>
          <Journey key={currentSpace.id} memories={memories} />
        </Suspense>
      )}
      {memories && !memories.some(placeOf) && (
        <EmptyState icon="globe" card>
          הדרכון עוד ריק. תמונות שצולמו עם מיקום יסמנו כאן כל מקום שהייתם בו.
          <br />
          <Link to="/memories/import" className="btn small empty-cta">
            ייבוא תמונות
          </Link>
        </EmptyState>
      )}
    </>
  );
}
