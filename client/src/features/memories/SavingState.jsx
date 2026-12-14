/**
 * Under "שמירה": where what was written is right now. Each sentence shows only while it's true, and "in the journal" is
 * said only by the message that follows the server's answer. `draft` comes from useMemoryDraft.
 */
export default function SavingState({ draft, waiting }) {
  const onDevice = draft === 'stored';
  if (waiting)
    return (
      <p className="saving-state" role="status">
        <b>אין חיבור, והחוויה עוד לא ביומן.</b> היא תישמר בו לבד כשהחיבור יחזור, אם המסך הזה יישאר פתוח.{' '}
        {onDevice ? 'בינתיים היא שמורה כטיוטה במכשיר הזה.' : 'אי אפשר לשמור אותה במכשיר הזה, אז כדאי לא לסגור.'}
      </p>
    );
  if (!draft) return null;
  return (
    <p className={onDevice ? 'muted hint saving-state' : 'err saving-state'} role={onDevice ? undefined : 'alert'}>
      {onDevice
        ? 'הטיוטה שמורה במכשיר הזה. ביומן היא תופיע אחרי שמירה.'
        : 'אי אפשר לשמור טיוטה במכשיר הזה. מה שכתוב כאן יישאר רק עד שהמסך ייסגר.'}
    </p>
  );
}
