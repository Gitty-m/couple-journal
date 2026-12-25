import { Op } from 'sequelize';
import { COUPLE_QUESTIONS } from '../data/coupleQuestions.js';
import { CoupleAnswer, SpaceMember, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { newsService } from './news.service.js';

const HISTORY = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Today in Israel, as YYYY-MM-DD, whatever clock the server keeps. */
const israelDay = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(now);

/** Each journal goes through all the questions in its own order: a day's place, moved by a number of the journal's. */
function questionOf(spaceId, day) {
  let offset = 0;
  for (const char of spaceId) offset = (offset * 31 + char.charCodeAt(0)) % COUPLE_QUESTIONS.length;
  const dayNumber = Math.floor(Date.parse(day) / DAY_MS);
  return (dayNumber + offset) % COUPLE_QUESTIONS.length;
}

/** The partner in an active couple journal; anything else has no question of the day. */
async function partnerOf(space, userId) {
  const other =
    space.type === 'couple' &&
    (await SpaceMember.findOne({
      where: { spaceId: space.id, userId: { [Op.ne]: userId } },
      include: [{ model: User, attributes: ['id', 'name'] }],
    }));
  if (!other?.User) throw AppError.notFound('שאלת היום היא ליומן הזוגי, כששניכם בו');
  return other.User;
}

/**
 * The question of the day: both answer, and each sees the other's answer only after answering too. The one who
 * answers first can tell the partner (newsService.tell).
 */
export const questionService = {
  /** { day, question, mine, partner, partnerAnswered, partnerName }: `partner` is the answer, once I answered. */
  async today(space, userId, now = new Date()) {
    const partner = await partnerOf(space, userId);
    const day = israelDay(now);
    const answers = await CoupleAnswer.findAll({ where: { spaceId: space.id, day } });
    const mine = answers.find((a) => a.userId === userId) ?? null;
    const theirs = answers.find((a) => a.userId === partner.id) ?? null;
    const index = mine?.question ?? theirs?.question ?? questionOf(space.id, day);
    return {
      day,
      question: COUPLE_QUESTIONS[index],
      mine: mine?.text ?? null,
      partner: mine ? (theirs?.text ?? null) : null,
      partnerAnswered: Boolean(theirs),
      partnerName: partner.name,
    };
  },

  /** My answer to today's question, new or changed. Answers like today(). */
  async answer(space, user, text, now = new Date()) {
    const partner = await partnerOf(space, user.id);
    const day = israelDay(now);
    const theirs = await CoupleAnswer.findOne({ where: { spaceId: space.id, day, userId: partner.id } });
    const question = theirs?.question ?? questionOf(space.id, day);
    const mine = await CoupleAnswer.findOne({ where: { spaceId: space.id, day, userId: user.id } });
    if (mine) await mine.update({ text });
    else await CoupleAnswer.create({ spaceId: space.id, userId: user.id, day, question, text });
    if (!mine && !theirs) await newsService.tell(space, user, { kind: 'answer' });
    return this.today(space, user.id, now);
  },

  /** Earlier days both answered, newest first: { day, question, mine, partner }. */
  async history(space, userId, now = new Date()) {
    const partner = await partnerOf(space, userId);
    const answers = await CoupleAnswer.findAll({
      where: { spaceId: space.id, day: { [Op.lt]: israelDay(now) } },
      order: [['day', 'DESC']],
      limit: HISTORY * 2,
    });
    const byDay = new Map();
    for (const answer of answers) byDay.set(answer.day, { ...byDay.get(answer.day), [answer.userId]: answer });
    return [...byDay.entries()]
      .filter(([, both]) => both[userId] && both[partner.id])
      .slice(0, HISTORY)
      .map(([day, both]) => ({
        day,
        question: COUPLE_QUESTIONS[both[userId].question],
        mine: both[userId].text,
        partner: both[partner.id].text,
      }));
  },
};
