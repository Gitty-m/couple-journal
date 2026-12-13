import Icon from '../../../components/common/Icon.jsx';

/** A waiting card. With `max` it shows how far along; with `busy` an open-ended bar. */
export default function ImportProgress({ icon, title, children, value, max, busy = false }) {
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
