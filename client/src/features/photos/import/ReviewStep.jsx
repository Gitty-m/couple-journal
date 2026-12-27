import { useNavigate } from 'react-router-dom';
import { useToast } from '../../../context/ToastContext.jsx';
import { useSubmit } from '../../../hooks/useSubmit.js';
import { countLabel } from '../../../utils/text.js';
import ErrorMessage from '../../../components/common/ErrorMessage.jsx';
import CouplePicker from '../CouplePicker.jsx';
import MomentDraft from '../MomentDraft.jsx';
import { addedLabel } from './addedLabel.js';

/** The moments that were found, to choose and correct before anything is saved. */
export default function ReviewStep({ flow, onCancel }) {
  const navigate = useNavigate();
  const showToast = useToast();
  const chosen = flow.moments.filter((m) => m.include);
  const missingTitle = chosen.some((m) => !m.title.trim());

  const save = useSubmit(async () => {
    const { created } = await flow.save();
    showToast(addedLabel(created));
    navigate('/memories');
  });

  return (
    <>
      <p className="muted import-summary">
        מצאנו {countLabel(flow.moments.length, 'רגע אחד', 'רגעים')}. בחרו מה להכניס ליומן ותקנו את השמות.
        {!flow.aiEnabled && ' השמות נבנו מהמקום והתאריך.'}
        {flow.knownPhotoIds.length > 0 &&
          ` ${countLabel(flow.knownPhotoIds.length, 'תמונה אחת כבר ביומן ולא תתווסף שוב', 'תמונות כבר ביומן ולא יתווספו שוב')}.`}
        {flow.undatedPhotoIds.length > 0 &&
          ` ${countLabel(flow.undatedPhotoIds.length, 'תמונה אחת בלי תאריך צילום לא נכללה', 'תמונות בלי תאריך צילום לא נכללו')}.`}
        {flow.unopened.length > 0 &&
          ` ${countLabel(flow.unopened.length, 'תמונה אחת לא נפתחה', 'תמונות לא נפתחו')} (למשל HEIC במחשב).`}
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
        <button type="button" className="btn danger block" disabled={save.pending} onClick={onCancel}>
          ביטול
        </button>
      </div>
    </>
  );
}
