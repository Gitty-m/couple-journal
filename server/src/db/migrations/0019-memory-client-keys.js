// memories.client_key: the browser's own id for a memory it writes. Saved again, because the answer was lost on the way, it
// is the same memory and not a second one.

const INDEX = ['created_by', 'client_key'];

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('memories', 'client_key', { type: Sequelize.UUID, allowNull: true });
  await queryInterface.addIndex('memories', INDEX, { unique: true });
}

// DROP COLUMN rather than removeColumn, which loses the table's indexes and ON DELETE rules on SQLite (see 0009).
export async function down({ queryInterface }) {
  await queryInterface.removeIndex('memories', INDEX);
  await queryInterface.sequelize.query('ALTER TABLE "memories" DROP COLUMN "client_key"');
}
