import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocial } from '../context/SocialContext.jsx';
import { useSpace } from '../context/SpaceContext.jsx';
import Icon from '../components/common/Icon.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import { spaceTitle } from '../components/layout/navigation.js';
import { listed } from '../utils/text.js';

/** Everything that isn't in the bottom bar, by area: the rest of our space, the community, and the account. */
const sections = (isPrivate, isPaired, features) => [
  {
    title: spaceTitle(isPrivate),
    items: [
      { to: '/events', icon: 'calendar', title: 'אירועים', sub: 'תאריכים חשובים וספירה לאחור' },
      { to: '/ideas', icon: 'lightbulb', title: 'רעיונות', sub: 'דייטים, מתנות וברכות' },
      {
        to: '/couple',
        icon: 'users',
        title: 'אנחנו',
        sub: isPaired ? 'הזמן שלכם ביחד, אבני דרך ומספרים' : 'חיבור ליומן משותף',
      },
    ],
  },
  {
    title: 'קהילה',
    tone: 'g-violet',
    items: [
      {
        to: '/feed',
        icon: 'globe',
        title: 'קהילה',
        sub: listed(['הפיד', features.stories && 'סטוריז', features.explore && 'פרופילים שכדאי להכיר']),
      },
      {
        to: '/notifications',
        icon: 'bell',
        title: 'התראות',
        sub: listed(['עוקבים', 'לייקים', 'תגובות', features.tags && 'תיוגים']),
        badge: true,
      },
      { to: '/profile', icon: 'user', title: 'הפרופיל', sub: 'איך אחרים רואים אתכם' },
      { to: '/privacy', icon: 'shield', title: 'מרכז הפרטיות', sub: 'מה משותף, מי עוקב, חסימות' },
    ],
  },
  {
    title: 'חשבון',
    items: [{ to: '/settings', icon: 'settings', title: 'הגדרות', sub: 'פרופיל, חשבון וסל המחזור' }],
  },
];

export default function MorePage() {
  const unread = useSocial()?.unread ?? 0;
  const { isPrivate, coupleSpace } = useSpace();
  const { features } = useAuth();
  return (
    <>
      <PageHeader title="עוד" />
      {sections(isPrivate, Boolean(coupleSpace), features).map((section) => (
        <section key={section.title}>
          <h2 className="section-title">{section.title}</h2>
          <div className="list list-grid menu-list">
            {section.items.map((item) => (
              <Link key={item.to} to={item.to} className="row">
                <span className={section.tone ? `badge ${section.tone}` : 'badge'}>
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
