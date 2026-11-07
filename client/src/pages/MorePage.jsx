import { Link } from 'react-router-dom';
import { useSocial } from '../context/SocialContext.jsx';
import Icon from '../components/common/Icon.jsx';
import PageHeader from '../components/common/PageHeader.jsx';

const SECTIONS = [
  {
    title: 'רשת',
    items: [
      { to: '/feed', icon: 'sparkles', title: 'פיד', sub: 'סטוריז, חוויות ופרופילים שכדאי להכיר' },
      { to: '/profile', icon: 'user', title: 'הפרופיל', sub: 'איך אחרים רואים אתכם' },
      { to: '/notifications', icon: 'bell', title: 'התראות', sub: 'עוקבים, לייקים, תגובות ותיוגים', badge: true },
      { to: '/privacy', icon: 'shield', title: 'מרכז הפרטיות', sub: 'מה משותף, מי עוקב, חסימות' },
    ],
  },
  {
    title: 'היומן',
    items: [
      { to: '/events', icon: 'calendar', title: 'אירועים', sub: 'תאריכים חשובים וספירה לאחור' },
      { to: '/ideas', icon: 'lightbulb', title: 'רעיונות', sub: 'דייטים, מתנות וברכות' },
      { to: '/couple', icon: 'users', title: 'בן/בת הזוג', sub: 'חיבור ליומן משותף' },
      { to: '/settings', icon: 'settings', title: 'הגדרות', sub: 'פרופיל וחשבון' },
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
                <span className="badge">
                  <Icon name={item.icon} size={21} />
                </span>
                <span className="body">
                  <span className="title">{item.title}</span>
                  <span className="sub">{item.sub}</span>
                </span>
                {item.badge && unread > 0 && <span className="count-badge">{unread}</span>}
                <Icon name="chevron-left" size={18} className="chevron" />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
