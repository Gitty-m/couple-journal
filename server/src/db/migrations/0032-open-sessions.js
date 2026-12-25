// open_sessions: the account's signed-in devices, so one can be seen and signed out from another (a lost phone).
// id: the session token's jti. device: a plain name from the browser's own description, no address kept.
// Tokens from before this list still open the app; they just aren't listed.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.createTable('open_sessions', {
    id: { type: Sequelize.UUID, primaryKey: true },
    user_id: {
      type: Sequelize.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    device: { type: Sequelize.STRING(80), allowNull: false },
    created_at: { type: Sequelize.DATE, allowNull: false },
    last_seen_at: { type: Sequelize.DATE, allowNull: false },
    expires_at: { type: Sequelize.DATE, allowNull: false },
  });
  await queryInterface.addIndex('open_sessions', ['user_id']);
  await queryInterface.addIndex('open_sessions', ['expires_at']);
}

export async function down({ queryInterface }) {
  await queryInterface.dropTable('open_sessions');
}
