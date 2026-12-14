import { useConfirm } from '../context/ConfirmContext.jsx';
import { usePhotoImport } from '../features/photos/usePhotoImport.js';
import PhotoPicker from '../features/photos/PhotoPicker.jsx';
import DoneStep from '../features/photos/import/DoneStep.jsx';
import ImportProgress from '../features/photos/import/ImportProgress.jsx';
import LeftoverNotice from '../features/photos/import/LeftoverNotice.jsx';
import ReviewStep from '../features/photos/import/ReviewStep.jsx';
import StoppedStep from '../features/photos/import/StoppedStep.jsx';
import WhoStep from '../features/photos/import/WhoStep.jsx';
import PageHeader from '../components/common/PageHeader.jsx';

/** Builds memories from photos: pick, upload, find the couple, then build automatically or review and save. */
export default function PhotoImportPage() {
  const confirm = useConfirm();
  const flow = usePhotoImport();

  const cancel = async () => {
    const yes = await confirm({
      title: 'לבטל את הייבוא?',
      body: 'התמונות שהועלו יימחקו.',
      confirmLabel: 'לבטל את הייבוא',
      cancelLabel: 'להמשיך בייבוא',
      tone: 'danger',
    });
    if (yes) flow.cancel();
  };

  return (
    <div className="narrow">
      <PageHeader title="ייבוא מתמונות" backTo="/memories" />

      {flow.step === 'pick' && flow.leftover && <LeftoverNotice flow={flow} />}
      {flow.step === 'pick' && <PhotoPicker onPick={flow.start} error={flow.error} />}

      {flow.step === 'upload' && (
        <ImportProgress icon="image-plus" title="מעלים את התמונות" value={flow.done} max={flow.total}>
          {flow.done} מתוך {flow.total}
          {flow.unopened.length > 0 && ` · ${flow.unopened.length} לא נפתחו`}
        </ImportProgress>
      )}

      {flow.step === 'stopped' && <StoppedStep flow={flow} onCancel={cancel} />}

      {flow.step === 'plan' && (
        <ImportProgress icon="sparkles" title="מסדרים את התמונות לרגעים" busy>
          מזהים תאריכים ומקומות. זה יכול לקחת כדקה.
        </ImportProgress>
      )}

      {flow.step === 'faces' && (
        <ImportProgress icon="search" title="מחפשים אתכם בתמונות" value={flow.done} max={flow.total} busy>
          {flow.done === 0 ? 'מכינים את הזיהוי...' : `${flow.done} מתוך ${flow.total}.`} הזיהוי נעשה רק כאן בדפדפן, ולא
          נשלח לשום מקום.
        </ImportProgress>
      )}

      {flow.step === 'who' && <WhoStep flow={flow} onCancel={cancel} />}
      {flow.step === 'saving' && <ImportProgress icon="book" title="בונים את היומן" busy />}
      {flow.step === 'done' && <DoneStep flow={flow} />}
      {flow.step === 'review' && <ReviewStep flow={flow} onCancel={cancel} />}
    </div>
  );
}
