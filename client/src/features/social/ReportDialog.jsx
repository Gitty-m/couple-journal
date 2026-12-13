import { useState } from 'react';
import { blocksApi } from '../../api/blocks.api.js';
import { reportsApi } from '../../api/reports.api.js';
import { REPORT_REASONS, REPORT_TITLES } from '../../constants/reports.js';
import { useSocial } from '../../context/SocialContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useChanged, useDirtyGuard } from '../../hooks/useDirtyGuard.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import ChoiceChips from '../../components/common/ChoiceChips.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import FormField from '../../components/common/FormField.jsx';
import Modal from '../../components/common/Modal.jsx';

const REASONS = Object.entries(REPORT_REASONS).map(([value, label]) => ({ value, label }));

function ReportForm({ targetType, targetId, profile, onDone }) {
  const social = useSocial();
  const [form, setForm] = useState({ reason: null, note: '', block: false });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  useDirtyGuard(useChanged(form));

  const send = useSubmit(async () => {
    const { reason, note, block } = form;
    await reportsApi.send(social.spaceId, { targetType, targetId, reason, note });
    if (block) await blocksApi.block(social.spaceId, profile.id);
    onDone({ blocked: block });
  });

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation(); // React bubbles events out of the dialog, to a form it may sit in
        send.run();
      }}
    >
      <p className="muted">הדיווח מגיע למי שמנהל את האתר. מי שדיווחת עליו לא יידע ממי הוא הגיע.</p>
      <ChoiceChips
        name="reason"
        label="מה הבעיה?"
        options={REASONS}
        value={form.reason}
        onChange={(reason) => set({ reason })}
      />
      <FormField
        label="משהו שכדאי לדעת? (לא חובה)"
        as="textarea"
        rows={2}
        maxLength={500}
        value={form.note}
        onChange={(e) => set({ note: e.target.value })}
      />
      <label className="check">
        <input type="checkbox" checked={form.block} onChange={(e) => set({ block: e.target.checked })} />
        <span>גם לחסום את {profile.displayName}, כדי שלא נראה אחד את השני</span>
      </label>
      <ErrorMessage error={send.error} />
      <button className="btn block" disabled={send.pending || !form.reason}>
        {send.pending ? 'שולחים...' : 'שליחה'}
      </button>
    </form>
  );
}

/** Reports one thing in the community: why, a note, and whether to block the profile too. */
export default function ReportDialog({ targetType, targetId, profile, onClose, onBlocked }) {
  const showToast = useToast();
  const done = ({ blocked }) => {
    showToast('תודה, הדיווח התקבל');
    onClose();
    if (blocked) onBlocked();
  };
  return (
    <Modal title={REPORT_TITLES[targetType]} onClose={onClose}>
      <ReportForm targetType={targetType} targetId={targetId} profile={profile} onDone={done} />
    </Modal>
  );
}
