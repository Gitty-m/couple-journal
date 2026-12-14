// CLI: a double click on reports.cmd, on the computer the journal runs from. Goes over the problems people wrote about,
// and over what was reported in the community: hide it from everyone but the people it belongs to, or leave it. Works
// while the journal is running.
import { sequelize } from '../src/config/database.js';
import { problemService } from '../src/services/problem.service.js';
import { reportService } from '../src/services/report.service.js';
import { createPrompt } from './prompt.js';

const KINDS = { memory: 'Memory', comment: 'Comment', story: 'Story', profile: 'Profile' };
const DETAILS = { page: 'Page', error: 'Error', browser: 'Browser', screen: 'Screen', version: 'Version' };
const MAX_TEXT = 300;
const MAX_PROBLEM = 1000;

const prompt = createPrompt();
const things = (n) => (n === 1 ? '1 thing is' : `${n} things are`);

/** What people wrote, on one line and without anything that could control the window or turn its text around. */
function plain(text, max = MAX_TEXT) {
  // eslint-disable-next-line no-control-regex
  const line = text.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim();
  const characters = [...line];
  return characters.length > max ? `${characters.slice(0, max).join('')}…` : line;
}

function print({ targetType, handle, text, path, photoFiles, reports }) {
  const times = reports.length === 1 ? '' : `, reported ${reports.length} times`;
  console.log(`\n${KINDS[targetType]} by @${handle}${times}`);
  for (const { reason, note } of reports) console.log(`  Why:   ${reason}${note && `: ${plain(note)}`}`);
  if (text) console.log(`  Text:  ${plain(text)}`);
  console.log(`  Page:  ${path}`);
  for (const file of photoFiles) console.log(`  Photo: ${file}`);
}

/** h, l, or null: later. */
async function askWhatToDo() {
  for (;;) {
    const answer = await prompt.ask('h = hide it, l = leave it, Enter = later: ');
    const choice = answer?.trim().toLowerCase();
    if (!choice) return null;
    if (choice === 'h' || choice === 'l') return choice;
  }
}

async function goOverProblems() {
  const problems = await problemService.list();
  if (problems.length === 0) return;
  console.log(`${problems.length === 1 ? '1 problem was' : `${problems.length} problems were`} written about.`);
  for (const { id, text, details, createdAt } of problems) {
    console.log(`\nProblem, ${createdAt.toLocaleString('en-GB')}`);
    console.log(`  ${plain(text, MAX_PROBLEM)}`);
    for (const [key, label] of Object.entries(DETAILS))
      if (details[key]) console.log(`  ${`${label}:`.padEnd(9)}${plain(details[key])}`);
    const answer = await prompt.ask('d = done (deletes it), Enter = keep it: ');
    if (answer?.trim().toLowerCase() !== 'd') continue;
    await problemService.remove(id);
    console.log('Deleted.');
  }
  console.log('');
}

async function goOverReports() {
  const { items, gone } = await reportService.waiting();
  if (gone > 0) {
    const closed = gone === 1 ? '1 report was' : `${gone} reports were`;
    console.log(`${closed} closed: nobody else can see what it was about any more.`);
  }
  console.log(items.length ? `${things(items.length)} waiting.` : 'No reports are waiting.');
  for (const item of items) {
    print(item);
    const choice = await askWhatToDo();
    if (choice === 'h') await reportService.hide(item.targetType, item.targetId);
    if (choice === 'l') await reportService.leave(item.targetType, item.targetId);
    console.log(
      { h: 'Hidden. The people it belongs to still see it, with a note.', l: 'Left as it is.' }[choice] ?? 'Later.',
    );
  }
}

async function goOverHidden() {
  for (;;) {
    const items = await reportService.hidden();
    if (items.length === 0) return;
    console.log(`\n${things(items.length)} hidden now:`);
    items.forEach(({ targetType, handle, hiddenAt }, i) =>
      console.log(`  ${i + 1}. ${KINDS[targetType]} by @${handle}, since ${hiddenAt.toLocaleDateString('en-GB')}`),
    );
    const answer = await prompt.ask('A number shows it again, Enter = done: ');
    if (!answer?.trim()) return;
    const item = items[Number(answer) - 1];
    if (!item) continue;
    await reportService.showAgain(item.targetType, item.targetId);
    console.log('Shown again.');
  }
}

try {
  await goOverProblems();
  await goOverReports();
  await goOverHidden();
} catch (error) {
  // The table comes with the version of the journal that has reports.
  const missing = /no such (table|column)/.test(error.message);
  console.error(missing ? 'Start the journal once (start-journal.cmd), and try again.' : `\n${error.message}`);
  process.exitCode = 1;
} finally {
  prompt.close();
  await sequelize.close();
}
