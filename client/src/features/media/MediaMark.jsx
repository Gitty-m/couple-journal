import Icon from '../../components/common/Icon.jsx';

/** That a memory has a video or a voice recording in it, where only its words and photos show. `short`: only the icon. */
export default function MediaMark({ media, short = false }) {
  const has = (kind) => media?.some((item) => item.kind === kind);
  const marks = [has('video') && ['video', 'סרטון'], has('audio') && ['mic', 'הקלטה']].filter(Boolean);
  if (marks.length === 0) return null;
  return marks.map(([icon, label]) => (
    <span key={icon} className="media-mark">
      <Icon name={icon} size={short ? 15 : 13} />
      <span className={short ? 'sr-only' : undefined}>{label}</span>
    </span>
  ));
}
