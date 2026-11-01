import { useSearchParams } from 'react-router-dom';
import { useSpace } from '../context/SpaceContext.jsx';
import PartnerCard from '../features/couple/PartnerCard.jsx';
import InviteCode from '../features/couple/InviteCode.jsx';
import JoinCoupleForm from '../features/couple/JoinCoupleForm.jsx';
import PageHeader from '../components/common/PageHeader.jsx';

/** Connect with the partner: send an invite code, or join with one (also reached via /couple?code=...). */
export default function CouplePage() {
  const { coupleSpace } = useSpace();
  const [params] = useSearchParams();
  const code = params.get('code') ?? '';

  if (coupleSpace) {
    return (
      <>
        <PageHeader title="בן/בת הזוג" backTo="/more" />
        <div className="narrow">
          <PartnerCard />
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
