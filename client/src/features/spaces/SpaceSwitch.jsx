import { useSpace } from '../../context/SpaceContext.jsx';

const OPTIONS = [
  { mode: 'couple', label: '💑 שלנו' },
  { mode: 'personal', label: '🔒 שלי' },
];

/** Switches between the shared couple journal and the private personal one. Shown only once paired. */
export default function SpaceSwitch() {
  const { coupleSpace, currentSpace, setMode } = useSpace();
  if (!coupleSpace) return null;

  return (
    <div className="tabs space-switch" role="group" aria-label="איזה יומן">
      {OPTIONS.map((o) => {
        const on = currentSpace.type === o.mode;
        return (
          <button
            key={o.mode}
            type="button"
            aria-pressed={on}
            className={on ? 'on' : undefined}
            onClick={() => setMode(o.mode)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
