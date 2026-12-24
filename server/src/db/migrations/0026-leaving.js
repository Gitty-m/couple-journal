// Leaving a shared journal. spaces.ended_by: who disconnected it, so the other one is told by name; for 30 days
// after, both can still download a copy of it. spaces.member_left_at: when a partner deleted their account; the
// shared journal stays with the other one, who is told so.

const COLUMNS = ['ended_by', 'member_left_at'];

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('spaces', 'ended_by', { type: Sequelize.UUID, allowNull: true });
  await queryInterface.addColumn('spaces', 'member_left_at', { type: Sequelize.DATE, allowNull: true });
}

// DROP COLUMN rather than removeColumn, which loses the table's indexes and ON DELETE rules on SQLite (see 0009).
export async function down({ queryInterface }) {
  for (const column of COLUMNS) await queryInterface.sequelize.query(`ALTER TABLE "spaces" DROP COLUMN "${column}"`);
}
