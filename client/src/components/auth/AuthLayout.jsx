import Logo from '../common/Logo.jsx';

const HIGHLIGHTS = [
  { emoji: '📅', text: 'ימי הולדת, ימי נישואין ותזכורות' },
  { emoji: '📸', text: 'החוויות שלכם, יחד במקום אחד' },
  { emoji: '🔒', text: 'וגם יומן אישי, רק שלך' },
];

/** Sign-in and welcome screens. On desktop a side panel introduces the app next to the form. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth fade-in">
      <aside className="auth-aside">
        <Logo size={72} />
        <h2>היומן הזוגי שלכם</h2>
        <ul>
          {HIGHLIGHTS.map((h) => (
            <li key={h.text}>
              <span aria-hidden="true">{h.emoji}</span>
              {h.text}
            </li>
          ))}
        </ul>
      </aside>
      <div className="card">
        <div className="head">
          <Logo size={64} />
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children}
        {footer && <div className="switch">{footer}</div>}
      </div>
    </div>
  );
}
