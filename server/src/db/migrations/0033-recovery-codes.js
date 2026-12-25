// users.recovery_code_hash: a code the account owner saved, to choose a new password without email (none is sent).
// Only its SHA-256 is kept; it works once. recovery_code_at: when it was made, shown in the settings.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('users', 'recovery_code_hash', { type: Sequelize.STRING(64), allowNull: true });
  await queryInterface.addColumn('users', 'recovery_code_at', { type: Sequelize.DATE, allowNull: true });
}

// DROP COLUMN rather than removeColumn: on SQLite, removeColumn rebuilds the table and loses its indexes.
export async function down({ queryInterface }) {
  await queryInterface.sequelize.query('ALTER TABLE "users" DROP COLUMN "recovery_code_at"');
  await queryInterface.sequelize.query('ALTER TABLE "users" DROP COLUMN "recovery_code_hash"');
}
