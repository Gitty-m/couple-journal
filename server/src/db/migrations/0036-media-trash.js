// memory_media: a recording or video taken out of a memory waits in the trash 30 days, like a photo
// (removed_from_memory_id, removed_at, removed_by), instead of being deleted at once.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('memory_media', 'removed_from_memory_id', { type: Sequelize.UUID, allowNull: true });
  await queryInterface.addColumn('memory_media', 'removed_at', { type: Sequelize.DATE, allowNull: true });
  await queryInterface.addColumn('memory_media', 'removed_by', { type: Sequelize.UUID, allowNull: true });
}

// DROP COLUMN rather than removeColumn: on SQLite, removeColumn rebuilds the table and loses its indexes.
export async function down({ queryInterface }) {
  for (const column of ['removed_by', 'removed_at', 'removed_from_memory_id'])
    await queryInterface.sequelize.query(`ALTER TABLE "memory_media" DROP COLUMN "${column}"`);
}
