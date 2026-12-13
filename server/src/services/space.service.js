import { Op } from 'sequelize';
import { Space, SpaceMember, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

const MEMBER_ATTRIBUTES = ['id', 'name', 'avatarUrl'];

/** The client-facing shape of a space: who's in it, never their credentials. */
function toSpaceDto(space) {
  return {
    id: space.id,
    type: space.type,
    relationshipStart: space.relationshipStart ?? null,
    members: space.members.map((m) => ({ id: m.id, name: m.name, avatarUrl: m.avatarUrl })),
  };
}

async function spaceIdsOf(userId) {
  const memberships = await SpaceMember.findAll({ where: { userId }, attributes: ['spaceId'] });
  return memberships.map((m) => m.spaceId);
}

export const spaceService = {
  /** Every user gets exactly one personal space, created together with the user. */
  async createPersonal(userId, { transaction } = {}) {
    const space = await Space.create({ type: 'personal' }, { transaction });
    await SpaceMember.create({ spaceId: space.id, userId }, { transaction });
    return space;
  },

  /** The user's active spaces (ended couple spaces are hidden), personal first. */
  async listForUser(userId) {
    const spaces = await Space.findAll({
      where: { id: { [Op.in]: await spaceIdsOf(userId) }, endedAt: null },
      include: { model: User, as: 'members', attributes: MEMBER_ATTRIBUTES, through: { attributes: [] } },
      order: [
        ['type', 'DESC'],
        ['createdAt', 'ASC'],
      ],
    });
    return spaces.map(toSpaceDto);
  },

  /**
   * Loads an active space the user belongs to. Anything else is a 404,
   * so other people's spaces look like they don't exist.
   */
  async getForMember(userId, spaceId) {
    const space = await Space.findOne({
      where: { id: spaceId, endedAt: null },
      include: { model: SpaceMember, where: { userId }, attributes: [] },
    });
    if (!space) throw AppError.notFound('היומן לא נמצא');
    return space;
  },

  findActiveCouple(userId, { transaction } = {}) {
    return Space.findOne({
      where: { type: 'couple', endedAt: null },
      include: { model: SpaceMember, where: { userId }, attributes: [] },
      transaction,
    });
  },

  /** Ids of the user's active spaces. */
  async activeIdsOf(userId, { transaction } = {}) {
    const spaces = await Space.findAll({
      where: { endedAt: null },
      include: { model: SpaceMember, where: { userId }, attributes: [] },
      attributes: ['id'],
      transaction,
    });
    return spaces.map((space) => space.id);
  },

  async getDto(spaceId) {
    const space = await Space.findByPk(spaceId, {
      include: { model: User, as: 'members', attributes: MEMBER_ATTRIBUTES, through: { attributes: [] } },
    });
    return toSpaceDto(space);
  },
};
