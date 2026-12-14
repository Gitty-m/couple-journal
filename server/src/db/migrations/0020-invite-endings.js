// couple_invites: an invitation is kept after it ends, so whoever opens it later is told what happened to it.
// ended_as is 'used' or 'cancelled'; one that only ran out has an expires_at that passed.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('couple_invites', 'ended_at', { type: Sequelize.DATE, allowNull: true });
  await queryInterface.addColumn('couple_invites', 'ended_as', { type: Sequelize.STRING(12), allowNull: true });
}

// The app before this one takes every invitation that didn't expire for an open one, so those that ended go.
export async function down({ queryInterface }) {
  await queryInterface.sequelize.query('DELETE FROM "couple_invites" WHERE "ended_at" IS NOT NULL');
  await queryInterface.sequelize.query('ALTER TABLE "couple_invites" DROP COLUMN "ended_as"');
  await queryInterface.sequelize.query('ALTER TABLE "couple_invites" DROP COLUMN "ended_at"');
}
