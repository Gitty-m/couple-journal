import { useEffect, useState } from 'react';
import { profileApi } from '../../api/profile.api.js';
import { useSocial } from '../../context/SocialContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import FormField from '../../components/common/FormField.jsx';
import Icon from '../../components/common/Icon.jsx';
import HandleField from './HandleField.jsx';

/**
 * The one-time step before sharing with everyone: name the profile, pick a handle, and make it public.
 * Spells out what others will see, so nothing becomes public by surprise.
 */
export default function GoPublicForm({ spaceId, onDone, onCancel }) {
  const social = useSocial();
  const [form, setForm] = useState(null);
  const [handleOk, setHandleOk] = useState(true);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    profileApi.get(spaceId).then((p) => setForm({ displayName: p.displayName, handle: p.handle, bio: p.bio }));
  }, [spaceId]);

  const save = useSubmit(async () => {
    const updated = await profileApi.update(spaceId, { ...form, visibility: 'public' });
    if (social?.spaceId === spaceId) social.setProfile(updated);
    await onDone(updated);
  });

  if (!form) return <p className="muted">טוען...</p>;

  return (
    <form
      className="form go-public"
      onSubmit={(e) => {
        e.preventDefault();
        // This form opens in a modal (a portal) that may sit inside another form, e.g. the memory form;
        // React bubbles events through portals, so don't let this submit reach (and submit) the outer one.
        e.stopPropagation();
        save.run();
      }}
    >
      <div className="go-public-intro">
        <Icon name="globe" size={24} />
        <p>
          כדי לשתף עם כולם, הפרופיל צריך להיות ציבורי. יראו בו רק את השם, שם המשתמש, כמה מילים עליכם ומה שתבחרו לפרסם.
          <b> כל השאר נשאר פרטי.</b>
        </p>
      </div>
      <FormField
        label="שם הפרופיל"
        required
        maxLength={60}
        value={form.displayName}
        onChange={(e) => set({ displayName: e.target.value })}
      />
      <HandleField
        spaceId={spaceId}
        value={form.handle}
        onChange={(handle) => set({ handle })}
        onAvailability={setHandleOk}
      />
      <FormField
        label="כמה מילים עליכם (לא חובה)"
        as="textarea"
        rows={2}
        maxLength={160}
        value={form.bio}
        onChange={(e) => set({ bio: e.target.value })}
        placeholder="למשל: זוג שאוהב לטייל ולבשל"
      />
      <ErrorMessage error={save.error} />
      <button className="btn block" disabled={save.pending || !handleOk || !form.displayName.trim()}>
        {save.pending ? 'רגע...' : 'להפוך את הפרופיל לציבורי'}
      </button>
      {onCancel && (
        <button type="button" className="btn danger block" onClick={onCancel}>
          לא עכשיו
        </button>
      )}
    </form>
  );
}
