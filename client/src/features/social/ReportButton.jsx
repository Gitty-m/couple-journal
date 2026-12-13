import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocial } from '../../context/SocialContext.jsx';
import { useAppLayout } from '../../hooks/useAppLayout.js';
import Icon from '../../components/common/Icon.jsx';
import ReportDialog from './ReportDialog.jsx';

/**
 * "דיווח" on someone else's content: nothing for a visitor who isn't signed in. Without children it's an icon.
 * `onBlocked`: what to do once their profile was blocked too (the feed, unless said otherwise).
 * `onOpenChange`: the dialog opened or closed.
 */
export default function ReportButton({
  targetType,
  targetId,
  profile,
  className = 'icon-btn',
  onBlocked,
  onOpenChange,
  children,
}) {
  const social = useSocial();
  const navigate = useNavigate();
  const { refreshData } = useAppLayout();
  const [open, setOpen] = useState(false);
  if (!social) return null;

  const show = (value) => {
    setOpen(value);
    onOpenChange?.(value);
  };
  const leave = () => {
    refreshData();
    navigate('/feed');
  };
  const iconOnly = !children;

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => show(true)}
        aria-label={iconOnly ? 'דיווח' : undefined}
        title={iconOnly ? 'דיווח' : undefined}
      >
        {children ?? <Icon name="flag" size={17} />}
      </button>
      {open && (
        <ReportDialog
          targetType={targetType}
          targetId={targetId}
          profile={profile}
          onClose={() => show(false)}
          onBlocked={onBlocked ?? leave}
        />
      )}
    </>
  );
}
