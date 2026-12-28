import { useSearchParams } from 'react-router-dom';
import { memoriesApi } from '../api/memories.api.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import CoupleCard from '../features/couple/CoupleCard.jsx';
import CoupleNumbers from '../features/couple/CoupleNumbers.jsx';
import InviteCode from '../features/couple/InviteCode.jsx';
import JoinCoupleForm from '../features/couple/JoinCoupleForm.jsx';
import Milestones from '../features/couple/Milestones.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import PageHeader from '../components/common/PageHeader.jsx';

/**
 * "אנחנו": the couple, their time together, milestones and numbers. Before pairing, the way to connect: send an
 * invite code, or join with one (also reached via /couple?code=...).
 */
export default function CouplePage() {
  const { coupleSpace } = useSpace();
  const [params] = useSearchParams();
  const code = params.get('code') ?? '';

  if (coupleSpace) return <Us />;

  const invite = (
    <section key="invite">
      <h2 className="section-title">הזמנת בן/בת הזוג</h2>
      <div className="card">
        <InviteCode />
      </div>
    </section>
  );
  const join = (
    <section key="join">
      <h2 className="section-title">קיבלתי קוד</h2>
      <div className="card">
        <JoinCoupleForm initialCode={code} />
      </div>
    </section>
  );

  return (
    <>
      <PageHeader title="בן/בת הזוג" backTo="/more" />
      <div className="columns">{code ? [join, invite] : [invite, join]}</div>
    </>
  );
}

/** From the personal journal too, everything here is of both: the memories are the couple journal's. */
function Us() {
  const { dataVersion } = useAppLayout();
  const { coupleSpace, partner, relationshipStart } = useSpace();
  const loaded = useAsyncData(() => memoriesApi.list(coupleSpace.id), [coupleSpace.id], { version: dataVersion });
  const memories = loaded.data;

  return (
    <>
      <PageHeader title="אנחנו" backTo="/more" />
      <div className="couple-layout">
        <div>
          <CoupleCard />
          <LoadStatus of={loaded} title="המספרים לא נטענו" shape={null} compact />
          {memories && <CoupleNumbers memories={memories} />}
        </div>
        <div>
          <Milestones start={relationshipStart} memories={memories} />
          <p className="muted small-note">
            {partner
              ? 'שניכם רואים ומעדכנים את היומן הזוגי. מה שב"שלי" נשאר רק אצלך.'
              : 'היומן הזוגי נשאר אצלך, עם כל מה שהיה בו. החשבון השני נמחק.'}
          </p>
        </div>
      </div>
    </>
  );
}
