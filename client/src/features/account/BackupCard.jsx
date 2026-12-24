import { backupsApi } from '../../api/backups.api.js';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { timeAgo } from '../../utils/dates.js';
import Icon from '../../components/common/Icon.jsx';
import LoadStatus from '../../components/common/LoadStatus.jsx';

/** Past this, a daily backup has failed at least once. */
const LATE_MS = 2 * 24 * 60 * 60 * 1000;

/** When the computer that runs the journal last backed it up, and whether that copy would survive its disk. */
export default function BackupCard() {
  const loaded = useAsyncData(() => backupsApi.status());
  const status = loaded.data;
  if (status && !status.supported) return null;

  return (
    <section id="backup">
      <h2 className="section-title">גיבוי</h2>
      <LoadStatus of={loaded} title="מצב הגיבוי לא נטען" />
      {status && (
        <div className="card stack">
          <div className="backup-latest">
            {status.latestAt ? `הגיבוי האחרון: ${timeAgo(status.latestAt)}` : 'עוד לא נעשה גיבוי'}
          </div>
          <p className="muted">
            {status.auto
              ? 'המחשב שהיומן רץ עליו מגבה אותו פעם ביום, עם כל התמונות.'
              : 'הגיבוי האוטומטי כבוי במחשב שהיומן רץ עליו.'}
          </p>
          {status.auto && status.latestAt && Date.now() - new Date(status.latestAt) > LATE_MS && (
            <div className="banner">
              <Icon name="alert" size={20} />
              <span>
                הגיבוי היומי לא הצליח בימים האחרונים. כדאי לבדוק במחשב שהיומן רץ עליו שיש מקום בכונן של הגיבוי, ושהיומן
                עדיין פועל שם.
              </span>
            </div>
          )}
          {status.sameDisk && (
            <div className="banner">
              <Icon name="alert" size={20} />
              <span>הגיבוי שמור על אותו כונן כמו היומן, אז תקלה בכונן תפגע בשניהם. כדאי לשמור אותו על כונן אחר.</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
