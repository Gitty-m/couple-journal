// Spaces: a personal space for every user, and (later) a shared space per couple.
// Backfills a personal space for every existing user.
import { randomUUID } from 'node:crypto';

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.createTable('spaces', {
    id: { type: Sequelize.UUID, primaryKey: true },
    type: { type: Sequelize.STRING(20), allowNull: false },
    created_at: { type: Sequelize.DATE, allowNull: false },
    updated_at: { type: Sequelize.DATE, allowNull: false },
  });

  await queryInterface.createTable('space_members', {
    space_id: {
      type: Sequelize.UUID,
      primaryKey: true,
      references: { model: 'spaces', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    user_id: {
      type: Sequelize.UUID,
      primaryKey: true,
      references: { model: 'users', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    created_at: { type: Sequelize.DATE, allowNull: false },
    updated_at: { type: Sequelize.DATE, allowNull: false },
  });
  await queryInterface.addIndex('space_members', ['user_id']);

  const users = await queryInterface.sequelize.query('SELECT id FROM users', {
    type: Sequelize.QueryTypes.SELECT,
  });
  if (!users.length) return;

  const now = new Date();
  const spaces = users.map(() => ({ id: randomUUID(), type: 'personal', created_at: now, updated_at: now }));
  await queryInterface.bulkInsert('spaces', spaces);
  await queryInterface.bulkInsert(
    'space_members',
    users.map((user, i) => ({ space_id: spaces[i].id, user_id: user.id, created_at: now, updated_at: now })),
  );
}

export async function down({ queryInterface }) {
  await queryInterface.dropTable('space_members');
  await queryInterface.dropTable('spaces');
}
