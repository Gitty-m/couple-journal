import { Link, useNavigate } from 'react-router-dom';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useSubmit } from '../hooks/useSubmit.js';
import { countLabel } from '../utils/text.js';
import { usePhotoImport } from '../features/photos/usePhotoImport.js';
import PhotoPicker from '../features/photos/PhotoPicker.jsx';
import MomentDraft from '../features/photos/MomentDraft.jsx';
import CouplePicker from '../features/photos/CouplePicker.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Icon from '../components/common/Icon.jsx';

/** A waiting card. With `max` it shows how far along; with `busy` an open-ended bar. */
function Progress({ icon, title, children, value, max, busy = false }) {
  return (
    <div className="card import-progress" role="status">
      <span className="empty-icon import-icon">
        <Icon name={icon} size={26} />
      </span>
      <h2>{title}</h2>
      {max > 0 ? <progress value={value} max={max} /> : busy && <progress />}
      <p className="muted">{children}</p>
    </div>
  );
}

/** Builds memories from photos: pick, upload, find the couple, then build automatically or review and save. */
export default function PhotoImportPage() {
  const navigate = useNavigate();
  const showToast = useToast();
  const confirm = useConfirm();
  const flow = usePhotoImport();
  const chosen = flow.moments.filter((m) => m.include);
  const missingTitle = chosen.some((m) => !m.title.trim());

  const save = useSubmit(async () => {
    const { created } = await flow.save();
    showToast(created === 1 ? 'נוספה חוויה אחת ליומן' : `נוספו ${created} חוויות ליומן`);
    navigate('/memories');
  });

  const cancel = async () => {
    const yes = await confirm({
      title: 'לבטל את הייבוא?',
      body: 'התמונות שהועלו יימחקו.',
      confirmLabel: 'לבטל את הייבוא',
      cancelLabel: 'להמשיך בייבוא',
      tone: 'danger',
    });
    if (yes) flow.cancel();
  };

  return (
    <div className="narrow">
      <PageHeader title="ייבוא מתמונות" backTo="/memories" />

      {flow.step === 'pick' && <PhotoPicker onPick={flow.start} error={flow.error} />}

      {flow.step === 'upload' && (
        <Progress icon="image-plus" title="מעלים את התמונות" value={flow.done} max={flow.total}>
          {flow.done} מתוך {flow.total}
          {flow.failed > 0 && ` · ${flow.failed} לא נפתחו`}
        </Progress>
      )}

      {flow.step === 'stopped' && (
        <div className="card import-progress">
          <span className="empty-icon import-icon">
            <Icon name="image-plus" size={26} />
          </span>
          <h2>
            {countLabel(flow.uploadedIds.length, 'תמונה אחת עלתה', 'תמונות עלו')} מתוך {flow.total}
          </h2>
          <ErrorMessage error={flow.error} />
          <button type="button" className="btn block" onClick={flow.goOn}>
            להמשיך עם מה שעלה
          </button>
        </div>
      )}

      {flow.step === 'plan' && (
        <Progress icon="sparkles" title="מסדרים את התמונות לרגעים" busy>
          מזהים תאריכים ומקומות. זה יכול לקחת כדקה.
        </Progress>
      )}

      {flow.step === 'faces' && (
        <Progress icon="search" title="מחפשים אתכם בתמונות" value={flow.done} max={flow.total} busy>
          {flow.done === 0 ? 'מכינים את הזיהוי...' : `${flow.done} מתוך ${flow.total}.`} הזיהוי נעשה כאן בדפדפן,
          והתמונות לא נשלחות לשום מקום.
        </Progress>
      )}

      {flow.step === 'who' && (
        <div className="card import-progress">
          <span className="empty-icon import-icon">
            <Icon name="users" size={26} />
          </span>
          <h2>אלה אתם?</h2>
          <p className="muted">סימנו את מי שמופיע הכי הרבה. אפשר ללחוץ כדי לתקן.</p>
          <CouplePicker people={flow.people} couple={flow.couple} onChange={flow.setCouple} />
          <p className="muted">
            {flow.couple.length === 0 && 'בלי סימון ייכנסו כל הרגעים.'}
            {flow.couple.length > 0 &&
              (chosen.length === 1
                ? `ייכנס רגע אחד שאתם מופיעים בו, מתוך ${flow.moments.length}.`
                : `ייכנסו ${chosen.length} רגעים שאתם מופיעים בהם, מתוך ${flow.moments.length}.`)}
          </p>
          <button type="button" className="btn block" onClick={flow.build}>
            כן, לבנות את היומן
          </button>
          <button type="button" className="btn danger block" onClick={cancel}>
            ביטול
          </button>
        </div>
      )}

      {flow.step === 'saving' && <Progress icon="book" title="בונים את היומן" busy />}

      {flow.step === 'done' && (
        <div className="card import-progress" role="status">
          <span className="empty-icon import-icon done">
            <Icon name="check" size={26} />
          </span>
          <h2>{flow.created === 1 ? 'נוספה חוויה אחת ליומן' : `נוספו ${flow.created} חוויות ליומן`}</h2>
          {flow.people.length > 0 && flow.couple.length > 0 && flow.created < flow.moments.length && (
            <p className="muted">
              {countLabel(flow.moments.length - flow.created, 'רגע אחד בלי אתכם לא נכנס', 'רגעים בלי אתכם לא נכנסו')}.
            </p>
          )}
          <Link to="/memories" className="btn block">
            לראות ביומן
          </Link>
          <button type="button" className="btn ghost block" onClick={flow.reset}>
            לייבא עוד תמונות
          </button>
        </div>
      )}

      {flow.step === 'review' && (
        <>
          <p className="muted import-summary">
            מצאנו {countLabel(flow.moments.length, 'רגע אחד', 'רגעים')}. בחרו מה להכניס ליומן ותקנו את השמות.
            {!flow.aiEnabled && ' השמות נבנו מהמקום והתאריך.'}
            {flow.undatedPhotoIds.length > 0 &&
              ` ${countLabel(flow.undatedPhotoIds.length, 'תמונה אחת בלי תאריך צילום לא נכללה', 'תמונות בלי תאריך צילום לא נכללו')}.`}
            {flow.failed > 0 &&
              ` ${countLabel(flow.failed, 'תמונה אחת לא נפתחה', 'תמונות לא נפתחו')} (למשל HEIC במחשב).`}
          </p>

          {flow.people.length > 0 && (
            <div className="card couple-filter">
              <span className="muted">רגעים שאתם בהם מסומנים. מי אתם?</span>
              <CouplePicker people={flow.people} couple={flow.couple} onChange={flow.setCouple} />
            </div>
          )}

          <div className="stack">
            {flow.moments.map((moment) => (
              <MomentDraft
                key={moment.key}
                moment={moment}
                onChange={(changes) => flow.updateMoment(moment.key, changes)}
              />
            ))}
          </div>

          <div className="import-actions">
            <ErrorMessage error={save.error} />
            <button
              type="button"
              className="btn block"
              disabled={save.pending || chosen.length === 0 || missingTitle}
              onClick={() => save.run()}
            >
              {save.pending ? 'שומר...' : `שמירת ${countLabel(chosen.length, 'חוויה אחת', 'חוויות')} ביומן`}
            </button>
            <button type="button" className="btn danger block" disabled={save.pending} onClick={cancel}>
              ביטול
            </button>
          </div>
        </>
      )}
    </div>
  );
}
