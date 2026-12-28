import { memoriesApi } from '../api/memories.api.js';
import LoadStatus from '../components/common/LoadStatus.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { loadPart } from '../utils/loadPart.js';
import { placeOf } from '../features/places/journey.js';
import PlacesEmpty from '../features/places/PlacesEmpty.jsx';
import TypedPlaces from '../features/places/TypedPlaces.jsx';
import { placesOf } from '../features/memories/memoryFilters.js';

// The globe, with its map of the world, is fetched only by whoever comes here.
const loadJourney = () => loadPart(() => import('../features/places/Journey.jsx'));

/** "מקומות שביקרתם": everywhere the memories' photos were taken, on a globe the couple has ploughed. */
export default function PlacesPage() {
  const { dataVersion } = useAppLayout();
  const { currentSpace } = useSpace();
  const loaded = useAsyncData(() => memoriesApi.list(currentSpace.id), [currentSpace.id], { version: dataVersion });
  const memories = loaded.data;

  const hasPlaces = Boolean(memories?.some(placeOf));
  // Places written in memories that have no photo with a location: not on the globe, still theirs
  const typed = memories ? placesOf(memories.filter((memory) => !placeOf(memory))) : [];
  const part = useAsyncData(() => (hasPlaces ? loadJourney() : Promise.resolve(null)), [hasPlaces]);
  const Journey = part.data?.default;

  return (
    <>
      <PageHeader title="מקומות שביקרתם" backTo="/more" />
      <LoadStatus of={loaded} title="המקומות לא נטענו" shape="page" />
      {hasPlaces &&
        (part.error ? <LoadStatus of={part} title="הגלובוס לא נטען" /> : !Journey && <div className="globe" />)}
      {hasPlaces && Journey && <Journey key={currentSpace.id} memories={memories} />}
      {memories && !hasPlaces && <PlacesEmpty typed={typed} />}
      {part.error && (
        <TypedPlaces places={placesOf(memories)} title="המקומות ביומן" note="כל מקום פותח את החוויות שלו." />
      )}
      {hasPlaces && !part.error && typed.length > 0 && <TypedPlaces places={typed} />}
    </>
  );
}
