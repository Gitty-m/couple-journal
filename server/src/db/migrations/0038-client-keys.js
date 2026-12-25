// events.client_key, ideas.client_key: the browser's own id for what it writes, as memories have (0019). Sent again
// because the answer was lost on the way, or from two tabs at once, it is the same event or idea.

const INDEX = ['created_by', 'client_key'];

export async function up({ queryInterface, Sequelize }) {
  for (const table of ['events', 'ideas']) {
    await queryInterface.addColumn(table, 'client_key', { type: Sequelize.UUID, allowNull: true });
    await queryInterface.addIndex(table, INDEX, { unique: true });
  }
}

// DROP COLUMN rather than removeColumn: on SQLite, removeColumn rebuilds the table and loses its indexes.
export async function down({ queryInterface }) {
  for (const table of ['ideas', 'events']) {
    await queryInterface.removeIndex(table, INDEX);
    await queryInterface.sequelize.query(`ALTER TABLE "${table}" DROP COLUMN "client_key"`);
  }
}
