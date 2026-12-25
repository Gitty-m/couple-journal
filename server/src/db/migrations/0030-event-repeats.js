// Events that return every week or every month (besides yearly): events.repeat ('weekly' | 'monthly', or null) and
// events.repeat_until (the last day it may return on, or null for no end).

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('events', 'repeat', { type: Sequelize.STRING(10), allowNull: true });
  await queryInterface.addColumn('events', 'repeat_until', { type: Sequelize.DATEONLY, allowNull: true });
}

// A weekly or monthly event becomes a one-time event on its first date. DROP COLUMN rather than removeColumn, which
// loses the table's indexes and ON DELETE rules on SQLite (see 0009).
export async function down({ queryInterface }) {
  for (const column of ['repeat_until', 'repeat'])
    await queryInterface.sequelize.query(`ALTER TABLE "events" DROP COLUMN "${column}"`);
}
