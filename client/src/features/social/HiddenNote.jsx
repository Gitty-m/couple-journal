import Icon from '../../components/common/Icon.jsx';

/** On our own content that was hidden after a report: only we still see it. */
export default function HiddenNote() {
  return (
    <p className="hidden-note">
      <Icon name="ban" size={15} />
      הוסתר מהקהילה בעקבות דיווח
    </p>
  );
}
