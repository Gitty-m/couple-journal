import { useToast } from '../../context/ToastContext.jsx';
import Icon from '../../components/common/Icon.jsx';

/** Phones open their share sheet; computers copy the link. */
const canUseShareSheet = () => Boolean(navigator.share) && window.matchMedia('(pointer: coarse)').matches;

/** Shares an in-app path (e.g. /m/<id>) as a full link. */
export default function ShareButton({
  path,
  title,
  className = 'icon-btn',
  children = <Icon name="send" size={19} />,
}) {
  const showToast = useToast();

  const share = async () => {
    const url = `${window.location.origin}${path}`;
    if (canUseShareSheet()) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('הקישור הועתק');
    } catch {
      window.prompt('העתיקו את הקישור:', url);
    }
  };

  return (
    <button type="button" className={className} onClick={share} aria-label="שיתוף קישור" title="שיתוף קישור">
      {children}
    </button>
  );
}
