import { Link } from 'react-router-dom';
import PageHeader from '../components/common/PageHeader.jsx';

const ITEMS = [
  { to: '/couple', emoji: '💑', title: 'בן/בת הזוג', sub: 'חיבור ליומן משותף' },
  { to: '/ideas', emoji: '💡', title: 'רעיונות', sub: 'דייטים, מתנות וברכות' },
  { to: '/settings', emoji: '⚙️', title: 'הגדרות', sub: 'פרופיל וחשבון' },
];

export default function MorePage() {
  return (
    <>
      <PageHeader title="עוד" />
      <div className="list list-grid menu-list">
        {ITEMS.map((item) => (
          <Link key={item.to} to={item.to} className="row">
            <span className="badge">{item.emoji}</span>
            <span className="body">
              <span className="title">{item.title}</span>
              <span className="sub">{item.sub}</span>
            </span>
            <span className="chevron" aria-hidden="true">‹</span>
          </Link>
        ))}
      </div>
    </>
  );
}
