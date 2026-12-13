import { useSearchParams } from 'react-router-dom';
import { useSpace } from '../context/SpaceContext.jsx';
import CoupleCard from '../features/couple/CoupleCard.jsx';
import CoupleNumbers from '../features/couple/CoupleNumbers.jsx';
import InviteCode from '../features/couple/InviteCode.jsx';
import JoinCoupleForm from '../features/couple/JoinCoupleForm.jsx';
import Milestones from '../features/couple/Milestones.jsx';
import PageHeader from '../components/common/PageHeader.jsx';

/**
 * "אנחנו": the couple, their time together, milestones and numbers. Before pairing, the way to connect: send an
 * invite code, or join with one (also reached via /couple?code=...).
 */
export default function CouplePage() {
  const { coupleSpace, relationshipStart } = useSpace();
  const [params] = useSearchParams();
  const code = params.get('code') ?? '';

  if (coupleSpace) {
    return (
      <>
        <PageHeader title="אנחנו" backTo="/more" />
        <div className="narrow">
          <CoupleCard />
          {relationshipStart && <Milestones start={relationshipStart} />}
          <CoupleNumbers />
          <p className="muted small-note">שניכם רואים ומעדכנים את היומן הזוגי. מה שב"שלי" נשאר רק אצלך.</p>
        </div>
      </>
    );
  }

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
