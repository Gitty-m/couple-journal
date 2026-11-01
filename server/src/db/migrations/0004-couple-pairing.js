// Couple pairing: invite codes, and ended_at to freeze a couple space after a disconnect.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('spaces', 'ended_at', { type: Sequelize.DATE, allowNull: true });

  await queryInterface.createTable('couple_invites', {
    id: { type: Sequelize.UUID, primaryKey: true },
    code: { type: Sequelize.STRING(16), allowNull: false, unique: true },
    created_by: {
      type: Sequelize.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    expires_at: { type: Sequelize.DATE, allowNull: false },
    created_at: { type: Sequelize.DATE, allowNull: false },
    updated_at: { type: Sequelize.DATE, allowNull: false },
  });
  await queryInterface.addIndex('couple_invites', ['created_by']);
}

export async function down({ queryInterface }) {
  await queryInterface.dropTable('couple_invites');
  await queryInterface.removeColumn('spaces', 'ended_at');
}
