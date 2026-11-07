import { Link } from 'react-router-dom';
import { useSocial } from '../context/SocialContext.jsx';
import PageHeader from '../components/common/PageHeader.jsx';

const SECTIONS = [
  {
    title: 'רשת',
    items: [
      { to: '/profile', emoji: '👤', title: 'הפרופיל', sub: 'איך אחרים רואים אתכם' },
      { to: '/notifications', emoji: '🔔', title: 'התראות', sub: 'עוקבים, לייקים, תגובות ותיוגים', badge: true },
      { to: '/profiles', emoji: '🔎', title: 'גילוי פרופילים', sub: 'זוגות ואנשים לעקוב אחריהם' },
      { to: '/privacy', emoji: '🛡️', title: 'מרכז הפרטיות', sub: 'מה משותף, מי עוקב, חסימות' },
    ],
  },
  {
    title: 'היומן',
    items: [
      { to: '/events', emoji: '📅', title: 'אירועים', sub: 'תאריכים חשובים וספירה לאחור' },
      { to: '/ideas', emoji: '💡', title: 'רעיונות', sub: 'דייטים, מתנות וברכות' },
      { to: '/couple', emoji: '💑', title: 'בן/בת הזוג', sub: 'חיבור ליומן משותף' },
      { to: '/settings', emoji: '⚙️', title: 'הגדרות', sub: 'פרופיל וחשבון' },
    ],
  },
];

export default function MorePage() {
  const unread = useSocial()?.unread ?? 0;
  return (
    <>
      <PageHeader title="עוד" />
      {SECTIONS.map((section) => (
        <section key={section.title}>
          <h2 className="section-title">{section.title}</h2>
          <div className="list list-grid menu-list">
            {section.items.map((item) => (
              <Link key={item.to} to={item.to} className="row">
                <span className="badge">{item.emoji}</span>
                <span className="body">
                  <span className="title">{item.title}</span>
                  <span className="sub">{item.sub}</span>
                </span>
                {item.badge && unread > 0 && <span className="count-badge">{unread}</span>}
                <span className="chevron" aria-hidden="true">‹</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
