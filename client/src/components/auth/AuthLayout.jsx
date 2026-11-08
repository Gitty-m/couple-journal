import Icon from '../common/Icon.jsx';
import Logo from '../common/Logo.jsx';

const HIGHLIGHTS = [
  { icon: 'calendar', tone: 'g-amber', text: 'ימי הולדת, ימי נישואין ותזכורות' },
  { icon: 'image', tone: 'g-rose', text: 'החוויות שלכם, יחד במקום אחד' },
  { icon: 'lock', tone: 'g-violet', text: 'וגם יומן אישי, רק שלך' },
  { icon: 'shield', tone: 'g-mint', text: 'כל מה שתשתפו פרטי, עד שתבחרו אחרת' },
];

/** Sign-in and welcome screens. On desktop big words on the night's light introduce the app next to the form. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth fade-in">
      <aside className="auth-aside">
        <Logo size={64} />
        <h2>
          הסיפור שלכם,
          <br />
          <span className="grad-text">בעמוד אחד.</span>
        </h2>
        <p>יומן זוגי משותף לרגעים, לתאריכים ולרעיונות שלכם, ורשת שבה שום דבר לא יוצא בלי שתבחרו.</p>
        <ul>
          {HIGHLIGHTS.map((h) => (
            <li key={h.text}>
              <span className={`icon-wrap ${h.tone}`}>
                <Icon name={h.icon} size={18} />
              </span>
              {h.text}
            </li>
          ))}
        </ul>
      </aside>
      <div className="card">
        <div className="head">
          <Logo size={56} />
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children}
        {footer && <div className="switch">{footer}</div>}
      </div>
    </div>
  );
}
