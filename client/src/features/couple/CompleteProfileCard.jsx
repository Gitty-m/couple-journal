import { Link } from 'react-router-dom';

export default function CompleteProfileCard() {
  return (
    <Link to="/welcome" className="card hero hero-cta">
      <div className="big-emoji">💞</div>
      <div className="cta-title">בואו נכיר אתכם</div>
      <div className="unit">הוסיפו שמות ותאריך התחלה — ונספור יחד את הימים שלכם</div>
      <span className="btn light">להשלמת הפרופיל</span>
    </Link>
  );
}
