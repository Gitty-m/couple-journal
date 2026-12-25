// memories.shared_at, events.shared_at, ideas.shared_at: when its writer brought it from their own journal to the couple's.
// That is when it's news to the partner, whenever it was written. What is there already stays empty: it isn't news now.

const TABLES = ['memories', 'events', 'ideas'];

export async function up({ queryInterface, Sequelize }) {
  for (const table of TABLES)
    await queryInterface.addColumn(table, 'shared_at', { type: Sequelize.DATE, allowNull: true });
}

// DROP COLUMN rather than removeColumn: on SQLite, removeColumn rebuilds the table and loses its indexes.
export async function down({ queryInterface }) {
  for (const table of TABLES) await queryInterface.sequelize.query(`ALTER TABLE "${table}" DROP COLUMN "shared_at"`);
}
