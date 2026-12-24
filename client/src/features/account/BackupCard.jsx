import { useState } from 'react';
import { backupsApi } from '../../api/backups.api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { useSubmit } from '../../hooks/useSubmit.js';
import { timeAgo } from '../../utils/dates.js';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import Icon from '../../components/common/Icon.jsx';
import LoadStatus from '../../components/common/LoadStatus.jsx';

/** Past this, a daily backup has failed at least once. */
const LATE_MS = 2 * 24 * 60 * 60 * 1000;

const gigabytes = (bytes) =>
  `${new Intl.NumberFormat('he-IL', { maximumFractionDigits: bytes < 10 * 1024 ** 3 ? 1 : 0 }).format(bytes / 1024 ** 3)} GB`;

function Warning({ children }) {
  return (
    <div className="banner">
      <Icon name="alert" size={20} />
      <span>{children}</span>
    </div>
  );
}

/**
 * When the computer that runs the journal last backed it up. Where, and how that drive is, belong to whoever runs the
 * computer: the server tells them only to someone using the journal on the computer itself (`canChoose`).
 */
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
          {status.canChoose ? (
            <AtTheComputer status={status} onChange={(next) => loaded.setData(() => next)} />
          ) : (
            <p className="muted">
              המחשב שהיומן רץ עליו מגבה אותו. איפה הגיבוי נשמר ואיך הוא עובד, רואים כשפותחים את היומן במחשב עצמו.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** The whole picture, for whoever is at the computer that runs the journal. */
function AtTheComputer({ status, onChange }) {
  return (
    <>
      <p className="muted">
        {status.auto ? 'המחשב הזה מגבה את היומן פעם ביום, עם כל התמונות.' : 'הגיבוי האוטומטי כבוי במחשב הזה.'}
      </p>
      <div className="muted backup-where">
        התיקייה: <bdi dir="ltr">{status.dir}</bdi>
      </div>
      {!status.reachable && (
        <Warning>
          הכונן של הגיבוי לא מחובר עכשיו למחשב, אז בינתיים הגיבוי נשמר בתיקייה במחשב עצמו. כשמחברים אותו שוב, הגיבוי
          חוזר אליו מעצמו.
        </Warning>
      )}
      {status.auto && status.latestAt && Date.now() - new Date(status.latestAt) > LATE_MS && (
        <Warning>
          הגיבוי היומי לא הצליח בימים האחרונים. כדאי לבדוק שיש מקום בכונן של הגיבוי, ושהיומן עדיין פועל במחשב הזה.
        </Warning>
      )}
      {status.sameDisk && (
        <Warning>הגיבוי שמור על אותו כונן כמו היומן, אז תקלה בכונן תפגע בשניהם. כדאי לבחור כאן כונן אחר.</Warning>
      )}
      <DriveChooser chosen={status.chosen} onChosen={onChange} />
    </>
  );
}

/** At the computer itself: its other drives, and a backup to one of them now and every day after. */
function DriveChooser({ chosen, onChosen }) {
  const showToast = useToast();
  const [drives, setDrives] = useState(null);
  const find = useSubmit(async () => setDrives((await backupsApi.drives()).drives));
  const choose = useSubmit(async (drive) => {
    onChosen(await backupsApi.chooseDrive(drive));
    setDrives(null);
    showToast('הגיבוי נשמר בכונן החדש, ומעכשיו יישמר שם כל יום');
  });
  const back = useSubmit(async () => {
    onChosen(await backupsApi.forgetDrive());
    showToast('מעכשיו הגיבוי נשמר בתיקייה במחשב עצמו');
  });

  if (!drives)
    return (
      <>
        <button type="button" className="btn ghost" disabled={find.pending} onClick={() => find.run()}>
          {chosen ? 'בחירת כונן אחר לגיבוי' : 'בחירת כונן לגיבוי'}
        </button>
        {chosen && (
          <button type="button" className="btn ghost" disabled={back.pending} onClick={() => back.run()}>
            חזרה לתיקייה במחשב עצמו
          </button>
        )}
        <ErrorMessage error={find.error || back.error} />
      </>
    );

  return (
    <div className="stack">
      {drives.length === 0 ? (
        <p>לא נמצא במחשב כונן אחר מזה של היומן. אפשר לחבר דיסק חיצוני או דיסק און קי, ואז ללחוץ על ״חיפוש שוב״.</p>
      ) : (
        <>
          <p className="muted">
            הגיבוי יישמר בתיקייה חדשה בכונן שבוחרים, מיד ואז כל יום. הגיבויים הקודמים נשארים איפה שהם.
          </p>
          <div className="list grouped">
            {drives.map((drive) => (
              <div className="row" key={drive.path}>
                <span className="body">
                  <span className="title">
                    <bdi dir="ltr">{drive.path}</bdi>
                  </span>
                  <span className="sub">
                    פנויים <bdi dir="ltr">{gigabytes(drive.freeBytes)}</bdi> מתוך{' '}
                    <bdi dir="ltr">{gigabytes(drive.totalBytes)}</bdi>
                  </span>
                </span>
                <button
                  type="button"
                  className="btn small"
                  disabled={choose.pending}
                  onClick={() => choose.run(drive.path)}
                  aria-label={`לגבות לכאן: ${drive.path}`}
                >
                  {choose.pending ? 'שומר…' : 'לגבות לכאן'}
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      {choose.pending && (
        <p className="muted" role="status">
          שומר עכשיו גיבוי ראשון עם כל התמונות. כשיש הרבה תמונות זה יכול לקחת כמה דקות.
        </p>
      )}
      <ErrorMessage error={choose.error || find.error} />
      <button type="button" className="btn ghost" disabled={find.pending} onClick={() => find.run()}>
        חיפוש שוב
      </button>
    </div>
  );
}
