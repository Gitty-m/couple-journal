import { randomInt } from 'node:crypto';
import { Op } from 'sequelize';
import { sequelize, CoupleInvite, Space, SpaceMember, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { spaceService } from './space.service.js';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const CODE_LENGTH = 8;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I look-alikes

const ALREADY_PAIRED = 'כבר יש לך יומן זוגי מחובר';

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

export const coupleService = {
  /** Creates a fresh invite code, replacing any earlier one from the same user. */
  async createInvite(userId) {
    if (await spaceService.findActiveCouple(userId)) throw AppError.conflict(ALREADY_PAIRED);

    await this.cancelInvites(userId);
    const invite = await CoupleInvite.create({
      code: generateCode(),
      createdBy: userId,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    });
    return { code: invite.code, expiresAt: invite.expiresAt };
  },

  /** Makes every code this user has given out useless. */
  async cancelInvites(userId) {
    await CoupleInvite.destroy({ where: { createdBy: userId } });
  },

  /** Joins the inviter's couple space. Reactivates their old one if these two were paired before. */
  async join(userId, code) {
    const invite = await CoupleInvite.findOne({
      where: { code: code.trim().toUpperCase(), expiresAt: { [Op.gt]: new Date() } },
    });
    if (!invite) throw AppError.notFound('הקוד לא נמצא או שפג תוקפו');
    if (invite.createdBy === userId) throw AppError.badRequest('זה הקוד שלך — שלחו אותו לבן/בת הזוג');

    const spaceId = await sequelize.transaction(async (transaction) => {
      const [mine, theirs] = await Promise.all([
        spaceService.findActiveCouple(userId, { transaction }),
        spaceService.findActiveCouple(invite.createdBy, { transaction }),
      ]);
      if (mine) throw AppError.conflict(ALREADY_PAIRED);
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
      await CoupleInvite.destroy({ where: { createdBy: { [Op.in]: [userId, invite.createdBy] } }, transaction });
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

  /** Disconnects the couple for both partners. The space and its content are kept, frozen. */
  async disconnect(userId) {
    const space = await spaceService.findActiveCouple(userId);
    if (!space) throw AppError.notFound('אין יומן זוגי מחובר');
    await space.update({ endedAt: new Date() });
  },
};
