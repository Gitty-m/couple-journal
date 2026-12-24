// ended_sessions: sessions that were signed out of. A session token carries its own id (jti); one listed here opens
// nothing, even though the token itself is still valid. A row is kept only until the token would have expired anyway.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.createTable('ended_sessions', {
    id: { type: Sequelize.UUID, primaryKey: true },
    expires_at: { type: Sequelize.DATE, allowNull: false },
  });
  await queryInterface.addIndex('ended_sessions', ['expires_at']);
}

export async function down({ queryInterface }) {
  await queryInterface.dropTable('ended_sessions');
}
