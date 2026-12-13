// "How was it?" after a date or a trip. memories.event_id: the event a memory tells about, if it came from one.
// events.recap_dismissed_at: when a partner said not to ask about this one.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('memories', 'event_id', {
    type: Sequelize.UUID,
    allowNull: true,
    references: { model: 'events', key: 'id' },
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  });
  await queryInterface.addIndex('memories', ['event_id']);
  await queryInterface.addColumn('events', 'recap_dismissed_at', { type: Sequelize.DATE, allowNull: true });
}

// DROP COLUMN rather than removeColumn, which loses the table's indexes and ON DELETE rules on SQLite (see 0009).
export async function down({ queryInterface }) {
  await queryInterface.sequelize.query('ALTER TABLE "events" DROP COLUMN "recap_dismissed_at"');
  await queryInterface.removeIndex('memories', ['event_id']);
  await queryInterface.sequelize.query('ALTER TABLE "memories" DROP COLUMN "event_id"');
}
