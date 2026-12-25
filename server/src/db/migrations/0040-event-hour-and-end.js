// events.time: the hour it's at ("18:30"), and events.end_date: the last day of one that goes on for days (a holiday).
// Both empty in every event that is there already: it stays a whole day, on its one date.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('events', 'time', { type: Sequelize.STRING(5), allowNull: true });
  await queryInterface.addColumn('events', 'end_date', { type: Sequelize.DATEONLY, allowNull: true });
}

// DROP COLUMN rather than removeColumn: on SQLite, removeColumn rebuilds the table and loses its indexes.
export async function down({ queryInterface }) {
  for (const column of ['time', 'end_date'])
    await queryInterface.sequelize.query(`ALTER TABLE "events" DROP COLUMN "${column}"`);
}
