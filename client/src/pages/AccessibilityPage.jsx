import { Link } from 'react-router-dom';
import DocumentPage from '../features/documents/DocumentPage.jsx';
import ToFill from '../features/documents/ToFill.jsx';
import { problemUrl } from '../features/problems/problemDetails.js';

/** What was really checked (e2e/a11y.spec.js), and what wasn't. It claims to meet no standard. */
export default function AccessibilityPage() {
  return (
    <DocumentPage path="/accessibility">
      <section>
        <p>
          אנחנו רוצים שכל אחד ואחת יוכלו לכתוב ביומן ולקרוא בו. היומן לא עבר בדיקה של מומחה נגישות, ולכן אנחנו לא
          מצהירים שהוא עומד בתקן.
        </p>
      </section>
      <section>
        <h2>מה עשינו</h2>
        <ul>
          <li>לכל כפתור ושדה יש שם שקורא מסך יכול להקריא, ורואים מה מסומן כשעוברים עם המקלדת.</li>
          <li>חלון שנפתח שומר את המיקוד בתוכו, נסגר במקש Escape ומחזיר למקום שממנו נפתח.</li>
          <li>הטקסט כהה על רקע בהיר, בניגודיות של 4.5 ל־1 לפחות.</li>
          <li>בטלפון, מה שלוחצים עליו הוא בגודל של אצבע לפחות.</li>
          <li>מי שביקשו מהמכשיר פחות תנועה, לא יראו כאן אנימציות.</li>
          <li>כל מה שמוצג על הגלובוס כתוב גם ברשימה שמתחתיו.</li>
        </ul>
      </section>
      <section>
        <h2>מה בדקנו</h2>
        <p>
          בדיקה אוטומטית עוברת על המסכים הראשיים, בגודל של מחשב ושל טלפון, במנועים של Chrome, Safari ו־Firefox. בדיקה
          כזאת מוצאת רק חלק מהבעיות.
        </p>
        <p>
          בדקנו גם שאפשר להיכנס, לכתוב חוויה עם תמונה, לשמור ולסמן בסימנייה עם מקלדת בלבד, ושדבר לא נחתך כשהטקסט גדול פי
          שניים או במסך צר מאוד.
        </p>
      </section>
      <section>
        <h2>מה עוד לא נבדק</h2>
        <ul>
          <li>קוראי מסך אמיתיים, כמו VoiceOver באייפון, TalkBack באנדרואיד ו־NVDA במחשב.</li>
          <li>אייפון אמיתי, כולל המקלדת שלו. בדקנו במחשב, במסך בגודל של טלפון.</li>
          <li>שימוש של אנשים עם מוגבלות.</li>
        </ul>
      </section>
      <section>
        <h2>מגבלות ידועות</h2>
        <ul>
          <li>לתמונות אין תיאור במילים. קורא מסך יקריא את הכותרת ואת הטקסט של החוויה, ולא את מה שרואים בתמונה.</li>
          <li>סטורי מתחלף לבד אחרי כמה שניות. אפשר לעצור אותו בכפתור ההשהיה.</li>
          <li>מה שאנשים כותבים ומעלים לא עובר בדיקת נגישות.</li>
        </ul>
      </section>
      <section>
        <h2>נתקלתם בבעיה?</h2>
        <p>
          אפשר לכתוב לנו ב<Link to={problemUrl('/accessibility')}>דיווח על בעיה</Link>, גם בלי חשבון. אם חשוב לכם לקבל
          תשובה, כתבו שם איך לחזור אליכם.
        </p>
        <p>
          <ToFill>שם, טלפון ואימייל של מי שמטפל בפניות נגישות</ToFill>
        </p>
      </section>
    </DocumentPage>
  );
}
