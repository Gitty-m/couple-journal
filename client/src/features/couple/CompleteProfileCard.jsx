import { Link } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';

/** Home-page prompt for users who haven't added their names and when they got together yet. */
export default function CompleteProfileCard() {
  return (
    <Link to="/welcome" className="row prompt-row">
      <span className="badge">
        <Icon name="heart" size={20} />
      </span>
      <span className="body">
        <span className="title">בואו נכיר אתכם</span>
        <span className="sub">הוסיפו שמות ותאריך התחלה, ונספור יחד את הימים שלכם</span>
      </span>
      <Icon name="chevron-left" size={18} className="chevron" />
    </Link>
  );
}
