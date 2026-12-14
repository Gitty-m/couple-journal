import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { socialApi } from '../api/social.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocial } from '../context/SocialContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import EmptyState from '../components/common/EmptyState.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import Icon from '../components/common/Icon.jsx';
import Modal from '../components/common/Modal.jsx';
import { useRecordView } from '../features/activity/useRecordView.js';
import CommentsSection from '../features/social/CommentsSection.jsx';
import FeedMemoryCard from '../features/social/FeedMemoryCard.jsx';
import TagEditor from '../features/social/TagEditor.jsx';
import VisibilityPicker from '../features/social/VisibilityPicker.jsx';

/** The journal's shape of a memory, for its edit form (photos are reached through their space). */
const toJournalMemory = (m) => ({ ...m, photos: m.photos.map((p) => ({ ...p, spaceId: m.spaceId })) });

/**
 * One memory with its comments. Opens for anyone who may see it (a link works signed out);
 * its owners also choose who sees it, tag profiles, and edit it here.
 */
export default function MemoryPage() {
  const { id } = useParams();
  const social = useSocial();
  const { features } = useAuth();
  const { openDialog, dataVersion } = useAppLayout();
  const [tagging, setTagging] = useState(false);

  const loaded = useAsyncData(() => socialApi.memory(id, social?.spaceId), [id, social?.spaceId], {
    version: dataVersion,
  });
  const { data: memory, error, setData: setMemory } = loaded;
  useRecordView(memory, social?.spaceId);

  if (error?.status === 404) {
    return (
      <EmptyState icon="lock" card>
        <h1 className="empty-title">החוויה לא נמצאה</h1>
        <p>אולי היא נמחקה, או שהיא פרטית.</p>
        <Link to={social ? '/feed' : '/register'} className="btn small empty-cta">
          {social ? 'לפיד' : 'הצטרפות ליומן זוגי'}
        </Link>
      </EmptyState>
    );
  }
  if (!memory) return <LoadStatus of={loaded} title="החוויה לא נטענה" shape="page" asPage />;

  // New tags are found through explore's search; without it, tags can only be taken off.
  const canTag = features.tags && (features.explore || memory.tags.length > 0);

  return (
    <div className="memory-page">
      <FeedMemoryCard key={`${memory.id}-${memory.visibility}-${memory.tags.length}`} memory={memory} asPage>
        {memory.isMine && (
          <div className="owner-bar">
            <VisibilityPicker memory={memory} onChange={(visibility) => setMemory((m) => ({ ...m, visibility }))} />
            {canTag && memory.visibility !== 'private' && (
              <button type="button" className="vis-chip" onClick={() => setTagging(true)}>
                <Icon name="tag" size={15} />
                תיוג
              </button>
            )}
            <button type="button" className="vis-chip" onClick={() => openDialog('memory', toJournalMemory(memory))}>
              <Icon name="pencil" size={15} />
              עריכה
            </button>
          </div>
        )}
      </FeedMemoryCard>

      <CommentsSection memoryId={memory.id} />

      {!social && (
        <div className="card join-cta">
          <Icon name="heart" size={30} />
          <p>
            <b>יומן זוגי</b>: היומן המשותף שלכם, והרשת החברתית שבה הכול פרטי עד שאתם בוחרים לשתף.
          </p>
          <Link to="/register" className="btn">
            הצטרפות בחינם
          </Link>
        </div>
      )}

      {tagging && (
        <Modal title="מי איתכם בחוויה?" onClose={() => setTagging(false)}>
          <TagEditor
            memory={memory}
            onSaved={(tags) => {
              setMemory((m) => ({ ...m, tags }));
              setTagging(false);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
