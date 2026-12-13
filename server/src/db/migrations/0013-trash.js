// The trash: a deleted memory or event keeps its row (deleted_at, deleted_by) for 30 days, so it can be restored.

const TABLES = ['memories', 'events'];

export async function up({ queryInterface, Sequelize }) {
  for (const table of TABLES) {
    await queryInterface.addColumn(table, 'deleted_at', { type: Sequelize.DATE, allowNull: true });
    await queryInterface.addColumn(table, 'deleted_by', {
      type: Sequelize.UUID,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    });
    await queryInterface.addIndex(table, ['deleted_at']);
  }
}

// What is in the trash comes back to the journal rather than being lost, and to its members only.
export async function down({ queryInterface }) {
  await queryInterface.sequelize.query(`UPDATE "memories" SET visibility = 'private' WHERE deleted_at IS NOT NULL`);
  for (const table of TABLES) {
    await queryInterface.removeIndex(table, ['deleted_at']);
    await queryInterface.sequelize.query(`ALTER TABLE "${table}" DROP COLUMN "deleted_by"`);
    await queryInterface.sequelize.query(`ALTER TABLE "${table}" DROP COLUMN "deleted_at"`);
  }
}
