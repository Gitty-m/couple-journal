import Icon from '../common/Icon.jsx';
import Logo from '../common/Logo.jsx';

const HIGHLIGHTS = [
  { icon: 'calendar', text: 'ימי הולדת, ימי נישואין ותזכורות' },
  { icon: 'image', text: 'החוויות שלכם, יחד במקום אחד' },
  { icon: 'lock', text: 'וגם יומן אישי, רק שלך' },
  { icon: 'shield', text: 'כל מה שתשתפו פרטי, עד שתבחרו אחרת' },
];

/** Sign-in and welcome screens. On desktop a dark panel introduces the app next to the form. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth fade-in">
      <aside className="auth-aside">
        <Logo size={56} />
        <h2>
          הסיפור שלכם,
          <br />
          <em>בעמוד אחד.</em>
        </h2>
        <p>יומן זוגי משותף לרגעים, לתאריכים ולרעיונות שלכם, ורשת שבה שום דבר לא יוצא בלי שתבחרו.</p>
        <ul>
          {HIGHLIGHTS.map((h) => (
            <li key={h.text}>
              <span className="icon-wrap">
                <Icon name={h.icon} size={18} />
              </span>
              {h.text}
            </li>
          ))}
        </ul>
      </aside>
      <div className="card">
        <div className="head">
          <Logo size={48} />
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children}
        {footer && <div className="switch">{footer}</div>}
      </div>
    </div>
  );
}
