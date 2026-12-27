import { Link } from 'react-router-dom';
import { useSpace } from '../context/SpaceContext.jsx';
import Icon from '../components/common/Icon.jsx';
import { hueOf } from '../components/common/hues.js';
import PageHeader from '../components/common/PageHeader.jsx';
import { spaceTitle } from '../components/layout/navigation.js';

/** Everything that isn't in the bottom bar, by area: the rest of our space, and the account. */
const sections = (isPrivate, isPaired) => [
  {
    title: spaceTitle(isPrivate),
    items: [
      { to: '/places', icon: 'map-pin', title: 'מקומות שביקרתם', sub: 'הגלובוס והדרכון שלכם' },
      { to: '/events', icon: 'calendar', title: 'אירועים', sub: 'תאריכים חשובים וספירה לאחור' },
      { to: '/ideas', icon: 'lightbulb', title: 'רעיונות', sub: 'דייטים, מתנות וברכות' },
      {
        to: '/couple',
        icon: 'users',
        title: 'אנחנו',
        sub: isPaired ? 'הזמן שלכם ביחד, אבני דרך ומספרים' : 'חיבור ליומן משותף',
      },
      { to: '/search', icon: 'search', title: 'חיפוש', sub: 'בחוויות, באירועים וברעיונות' },
    ],
  },
  {
    title: 'חשבון',
    items: [
      { to: '/activity', icon: 'clock', title: 'הפעילות שלי', sub: 'מה שצפית, אהבת, שיתפת ושמרת' },
      { to: '/settings', icon: 'settings', title: 'הגדרות', sub: 'חשבון, נעילה, מראה, עותק וגיבוי' },
    ],
  },
];

export default function MorePage() {
  const { isPrivate, coupleSpace } = useSpace();
  return (
    <>
      <PageHeader title="עוד" />
      {sections(isPrivate, Boolean(coupleSpace)).map((section) => (
        <section key={section.title}>
          <h2 className="section-title">{section.title}</h2>
          <div className="list grouped menu-list narrow">
            {section.items.map((item) => (
              <Link key={item.to} to={item.to} className="row">
                <span className={`badge bubble ${hueOf(item.icon)}`} aria-hidden="true">
                  <Icon name={item.icon} size={21} />
                </span>
                <span className="body">
                  <span className="title">{item.title}</span>
                  <span className="sub">{item.sub}</span>
                </span>
                <Icon name="chevron-left" size={18} className="chevron" />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
