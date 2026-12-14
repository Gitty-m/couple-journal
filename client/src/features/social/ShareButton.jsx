import { useShare } from '../../hooks/useShare.js';
import Icon from '../../components/common/Icon.jsx';

/** Shares an in-app path (e.g. /m/<id>) as a full link. */
export default function ShareButton({
  path,
  title,
  className = 'icon-btn',
  children = <Icon name="send" size={19} />,
}) {
  const share = useShare();
  const send = () => share({ title, url: `${window.location.origin}${path}` }, 'הקישור הועתק');

  return (
    <button type="button" className={className} onClick={send} aria-label="שיתוף קישור" title="שיתוף קישור">
      {children}
    </button>
  );
}
