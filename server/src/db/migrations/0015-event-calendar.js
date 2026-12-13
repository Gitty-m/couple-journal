// Yearly events can return on their Hebrew date. events.calendar: which calendar they return by, and every event from
// before stays on the Gregorian one. events.after_sunset: it happened in the evening, when the next Hebrew day began.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('events', 'calendar', {
    type: Sequelize.STRING(10),
    allowNull: false,
    defaultValue: 'gregorian',
  });
  await queryInterface.addColumn('events', 'after_sunset', {
    type: Sequelize.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  });
}

// DROP COLUMN rather than removeColumn, which loses the table's indexes and ON DELETE rules on SQLite (see 0009).
export async function down({ queryInterface }) {
  await queryInterface.sequelize.query('ALTER TABLE "events" DROP COLUMN "after_sunset"');
  await queryInterface.sequelize.query('ALTER TABLE "events" DROP COLUMN "calendar"');
}
