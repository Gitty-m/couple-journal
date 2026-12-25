// memory_comments.written_by: which member of the profile's journal wrote it. A couple's profile is the two of them,
// so between themselves each comment shows its writer; to anyone else it stays the profile. Older comments have none.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('memory_comments', 'written_by', {
    type: Sequelize.UUID,
    allowNull: true,
    references: { model: 'users', key: 'id' },
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  });
}

// DROP COLUMN rather than removeColumn: on SQLite, removeColumn rebuilds the table and loses its indexes.
export async function down({ queryInterface }) {
  await queryInterface.sequelize.query('ALTER TABLE "memory_comments" DROP COLUMN "written_by"');
}
