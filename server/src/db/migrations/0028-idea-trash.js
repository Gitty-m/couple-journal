// A deleted idea waits in the trash for 30 days, as memories and events do: ideas.deleted_at (Sequelize's paranoid
// column) and deleted_by (who deleted it, emptied when that account is deleted).

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('ideas', 'deleted_at', { type: Sequelize.DATE, allowNull: true });
  await queryInterface.addColumn('ideas', 'deleted_by', {
    type: Sequelize.UUID,
    allowNull: true,
    references: { model: 'users', key: 'id' },
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  });
  await queryInterface.addIndex('ideas', ['deleted_at']);
}

// Ideas still in the trash are deleted first: without these columns they would come back. DROP COLUMN rather than
// removeColumn, which loses the table's indexes and ON DELETE rules on SQLite (see 0009).
export async function down({ queryInterface }) {
  await queryInterface.sequelize.query('DELETE FROM "ideas" WHERE "deleted_at" IS NOT NULL');
  await queryInterface.removeIndex('ideas', ['deleted_at']);
  for (const column of ['deleted_by', 'deleted_at'])
    await queryInterface.sequelize.query(`ALTER TABLE "ideas" DROP COLUMN "${column}"`);
}
