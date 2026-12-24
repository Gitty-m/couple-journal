import { randomInt } from 'node:crypto';
import { Op } from 'sequelize';
import { sequelize, CoupleInvite, Space, SpaceMember, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { spaceService } from './space.service.js';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** An invitation that ended is remembered this long, to say what happened to it. */
const ENDED_KEPT_MS = 90 * 24 * 60 * 60 * 1000;
const CODE_LENGTH = 8;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I look-alikes

const ALREADY_PAIRED = 'כבר יש לך יומן זוגי מחובר';
/** The partner deleted their account: the shared journal stayed with this one, open, until they close it. */
const STILL_OPEN =
  'היומן המשותף הקודם עדיין פתוח אצלך. כדי לחבר בן או בת זוג, סוגרים אותו קודם בהגדרות, ואפשר להוריד ממנו עותק במשך 30 יום';
const alreadyPaired = (space) => AppError.conflict(space.memberLeftAt ? STILL_OPEN : ALREADY_PAIRED);

function generateCode() {
  return Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
}

/** A couple space these two shared before they disconnected, so reconnecting brings their history back. */
async function findEndedCoupleOf(userA, userB, transaction) {
  const memberships = await SpaceMember.findAll({
    where: { userId: userA },
    include: { model: Space, where: { type: 'couple', endedAt: { [Op.ne]: null } }, attributes: [] },
    attributes: ['spaceId'],
    transaction,
  });
  if (!memberships.length) return null;

  const shared = await SpaceMember.findOne({
    where: { userId: userB, spaceId: { [Op.in]: memberships.map((m) => m.spaceId) } },
    transaction,
  });
  return shared && Space.findByPk(shared.spaceId, { transaction });
}

/**
 * Sets up what the couple shares: the date they got together (the inviter's, if both entered one),
 * and a name for a partner who has none (the one the other partner entered for them).
 * Personal content is never moved here automatically; each partner chooses what to share.
 */
async function gatherCoupleFacts(space, inviterId, joinerId, transaction) {
  const [inviter, joiner] = await Promise.all([
    User.findByPk(inviterId, { transaction }),
    User.findByPk(joinerId, { transaction }),
  ]);

  if (!space.relationshipStart) {
    const relationshipStart = inviter.relationshipStart ?? joiner.relationshipStart;
    if (relationshipStart) await space.update({ relationshipStart }, { transaction });
  }

  for (const [user, other] of [
    [inviter, joiner],
    [joiner, inviter],
  ]) {
    if (!user.name && other.partnerName) await user.update({ name: other.partnerName }, { transaction });
  }
}

const isOpen = (createdBy) => ({ createdBy, endedAt: null, expiresAt: { [Op.gt]: new Date() } });

const toDto = (invite) => invite && { code: invite.code, expiresAt: invite.expiresAt };

/** The invitation with this code, if it still gives access. Otherwise it says why not, and never whose it was. */
async function findOpenInvite(code, transaction) {
  const invite = await CoupleInvite.findOne({ where: { code: code.trim().toUpperCase() }, transaction });
  if (!invite) throw AppError.notFound('אין הזמנה עם הקוד הזה', { code: 'invite_unknown' });
  if (invite.endedAs === 'used') throw AppError.gone('ההזמנה כבר נוצלה', { code: 'invite_used' });
  if (invite.endedAt) throw AppError.gone('ההזמנה בוטלה', { code: 'invite_cancelled' });
  if (invite.expiresAt <= new Date()) throw AppError.gone('ההזמנה פגה', { code: 'invite_expired' });
  return invite;
}

export const coupleService = {
  /** The invitation this user sent and that still waits, or null. */
  async getInvite(userId) {
    return toDto(await CoupleInvite.findOne({ where: isOpen(userId), order: [['createdAt', 'DESC']] }));
  },

  /** Creates a fresh invite code, replacing any earlier one from the same user. */
  async createInvite(userId) {
    const active = await spaceService.findActiveCouple(userId);
    if (active) throw alreadyPaired(active);

    await this.cancelInvites(userId);
    const longAgo = new Date(Date.now() - ENDED_KEPT_MS);
    await CoupleInvite.destroy({ where: { createdBy: userId, expiresAt: { [Op.lt]: longAgo } } });
    const invite = await CoupleInvite.create({
      code: generateCode(),
      createdBy: userId,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    });
    return toDto(invite);
  },

  /** Makes every code these users have given out useless. */
  async cancelInvites(userIds, transaction) {
    const where = { createdBy: userIds, endedAt: null };
    await CoupleInvite.update({ endedAt: new Date(), endedAs: 'cancelled' }, { where, transaction });
  },

  /** Joins the inviter's couple space. Reactivates their old one if these two were paired before. */
  async join(userId, code) {
    const spaceId = await sequelize.transaction(async (transaction) => {
      const invite = await findOpenInvite(code, transaction);
      if (invite.createdBy === userId) throw AppError.badRequest('זה הקוד שלך. שלחו אותו לבן או בת הזוג');
      const [mine, theirs] = await Promise.all([
        spaceService.findActiveCouple(userId, { transaction }),
        spaceService.findActiveCouple(invite.createdBy, { transaction }),
      ]);
      if (mine) throw alreadyPaired(mine);
      if (theirs) throw AppError.conflict('לבן/בת הזוג כבר יש יומן זוגי מחובר');

      let space = await findEndedCoupleOf(userId, invite.createdBy, transaction);
      if (space) {
        await space.update({ endedAt: null }, { transaction });
      } else {
        space = await Space.create({ type: 'couple' }, { transaction });
        await SpaceMember.bulkCreate(
          [
            { spaceId: space.id, userId: invite.createdBy },
            { spaceId: space.id, userId },
          ],
          { transaction },
        );
      }

      await gatherCoupleFacts(space, invite.createdBy, userId, transaction);
      await invite.update({ endedAt: new Date(), endedAs: 'used' }, { transaction });
      await this.cancelInvites([userId, invite.createdBy], transaction);
      return space.id;
    });

    return spaceService.getDto(spaceId);
  },

  /** Updates what the couple shares, e.g. when they got together. Either partner can change it. */
  async updateProfile(userId, profile) {
    const space = await spaceService.findActiveCouple(userId);
    if (!space) throw AppError.notFound('אין יומן זוגי מחובר');
    await space.update(profile);
    return spaceService.getDto(space.id);
  },

  /**
   * Disconnects the couple for both partners. The space and its content are kept, frozen; for COPY_DAYS days both can
   * still download a copy of it, and the other one is told who disconnected (spaceService.listRecentlyEnded).
   */
  async disconnect(userId) {
    const space = await spaceService.findActiveCouple(userId);
    if (!space) throw AppError.notFound('אין יומן זוגי מחובר');
    await space.update({ endedAt: new Date(), endedBy: userId });
  },
};
