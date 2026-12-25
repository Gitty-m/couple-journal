import { escapeHtml } from '../utils/html.js';

// The page inside an export (dataExport.service.js): all of the journal, to read in any browser, with no connection and
// no app. One file, with no script, and nothing in it comes from anywhere but the folder beside it.

const STYLE = `
:root { color-scheme: light; }
body { margin: 0; padding: 32px 18px 64px; background: #f8e3db; color: #12343b; font: 1rem/1.7 system-ui, 'Segoe UI', Arial, sans-serif; }
main { max-width: 760px; margin: auto; }
h1 { margin: 0; font-size: 2rem; } h2 { margin: 56px 0 4px; font-size: 1.6rem; } h3 { margin: 36px 0 10px; font-size: 1.15rem; }
p { margin: 6px 0; } .text { white-space: pre-wrap; } .about { color: #3c565c; font-size: .92rem; }
article, .list { margin: 14px 0; padding: 18px 20px; border-radius: 16px; background: #fffaf7; }
article { break-inside: avoid; } article h4 { margin: 0; font-size: 1.15rem; }
.list { padding-inline-start: 38px; } .list li { margin: 6px 0; }
.photos { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; margin-top: 12px; }
.photos img { display: block; width: 100%; border-radius: 10px; }
.notice { padding: 12px 16px; border: 1.5px solid #b3261e; border-radius: 12px; background: #fffaf7; }`;

const formatDate = (isoDate) =>
  new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(isoDate),
  );

/** A path inside the archive, as a link in the page. */
const href = (file) => escapeHtml(file.split('/').map(encodeURIComponent).join('/'));

const JOURNALS = { personal: 'היומן האישי', couple: 'היומן הזוגי' };
const IDEAS = { dates: 'רעיונות לדייטים', gifts: 'רעיונות למתנות', wishes: 'ברכות' };

const line = (parts) => escapeHtml(parts.filter(Boolean).join(' · '));

function memoryHtml({ title, date, mood, place, writtenBy, text, photos, media = [] }) {
  const images = photos
    .filter((photo) => photo.file)
    .map((photo) => `<a href="${href(photo.file)}"><img src="${href(photo.file)}" alt="" loading="lazy"></a>`);
  return `<article>
<h4>${escapeHtml(title)}</h4>
<p class="about">${line([formatDate(date), place, mood, writtenBy && `נכתב על ידי ${writtenBy}`])}</p>
${text ? `<p class="text">${escapeHtml(text)}</p>` : ''}
${images.length ? `<div class="photos">${images.join('')}</div>` : ''}
${media
  .filter((item) => item.file)
  .map((item) =>
    item.kind === 'video'
      ? `<video controls preload="metadata" src="${href(item.file)}"></video>`
      : `<audio controls preload="metadata" src="${href(item.file)}"></audio>`,
  )
  .join('\n')}
</article>`;
}

const REPEATS = { weekly: 'כל שבוע', monthly: 'כל חודש' };

function eventHtml({ title, date, time, endDate, yearly, repeat, notes }) {
  const when = endDate ? `${formatDate(date)} עד ${formatDate(endDate)}` : formatDate(date);
  return `<li><b>${escapeHtml(title)}</b> · ${line([when, time, yearly ? 'כל שנה' : REPEATS[repeat], notes])}</li>`;
}

const section = (title, items, content) => (items.length ? `<h3>${title} (${items.length})</h3>\n${content}` : '');

function questionHtml({ day, question, answers }) {
  const said = answers.map((a) => `<li>${line([a.writtenBy, a.text])}</li>`).join('');
  return `<li><b>${escapeHtml(question)}</b> · ${formatDate(day)}<ul>${said}</ul></li>`;
}

function journalHtml({ type, members, relationshipStart, memories, events, ideas, questions = [] }) {
  const ideaLists = Object.entries(IDEAS).map(([category, title]) => {
    const own = ideas.filter((idea) => idea.category === category);
    return section(title, own, `<ul class="list">${own.map((i) => `<li>${escapeHtml(i.text)}</li>`).join('')}</ul>`);
  });
  const isEmpty = !memories.length && !events.length && !ideas.length;
  return `<section>
<h2>${JOURNALS[type]}</h2>
<p class="about">${line([members.join(' ו'), relationshipStart && `ביחד מאז ${formatDate(relationshipStart)}`])}</p>
${isEmpty ? '<p>אין ביומן הזה עדיין כלום.</p>' : ''}
${section('חוויות', memories, memories.map(memoryHtml).join('\n'))}
${section('אירועים', events, `<ul class="list">${events.map(eventHtml).join('')}</ul>`)}
${ideaLists.join('')}
${section('שאלות היום', questions, `<ul class="list">${questions.map(questionHtml).join('')}</ul>`)}
</section>`;
}

const missingText = (count) =>
  count === 1
    ? 'תמונה אחת רשומה ביומן אבל הקובץ שלה לא נמצא בשרת, ולכן היא לא כאן.'
    : `${count} תמונות רשומות ביומן אבל הקבצים שלהן לא נמצאו בשרת, ולכן הן לא כאן.`;

/** `data` is what data.json holds. */
export function exportPage({ exportedAt, journals, missingPhotos }) {
  const missing = missingPhotos ? `<p class="notice">${missingText(missingPhotos)}</p>` : '';
  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>יומן זוגי: העותק שלי</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<h1>יומן זוגי</h1>
<p class="about">עותק מיום ${formatDate(exportedAt)}. הדף נפתח גם בלי אינטרנט, כל עוד הוא ליד התיקייה photos.</p>
<p class="about">אין בו מה שבסל המחזור, סטוריז, תגובות ולייקים, הרשימות של "הפעילות שלי", ומה ששמור ביומן האישי של בן או בת הזוג.</p>
${missing}
${journals.map(journalHtml).join('\n')}
</main>
</body>
</html>
`;
}
