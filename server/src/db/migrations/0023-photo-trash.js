// A photo taken out of a memory waits in the trash for 30 days instead of being deleted at once:
// photos.removed_from_memory_id (the memory it was in), removed_at and removed_by (who took it out).
// While it waits, memory_id is null, so it shows in no memory; removed_at tells it apart from an upload not saved yet.

const COLUMNS = ['removed_from_memory_id', 'removed_at', 'removed_by'];

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('photos', 'removed_from_memory_id', { type: Sequelize.UUID, allowNull: true });
  await queryInterface.addColumn('photos', 'removed_at', { type: Sequelize.DATE, allowNull: true });
  await queryInterface.addColumn('photos', 'removed_by', { type: Sequelize.UUID, allowNull: true });
  await queryInterface.addIndex('photos', ['removed_at']);
}

// DROP COLUMN rather than removeColumn, which loses the table's indexes and ON DELETE rules on SQLite (see 0009).
// Photos still in the trash are deleted first: without these columns they would look like unsaved uploads.
export async function down({ queryInterface }) {
  await queryInterface.sequelize.query('DELETE FROM "photos" WHERE "removed_at" IS NOT NULL');
  await queryInterface.removeIndex('photos', ['removed_at']);
  for (const column of COLUMNS) await queryInterface.sequelize.query(`ALTER TABLE "photos" DROP COLUMN "${column}"`);
}
