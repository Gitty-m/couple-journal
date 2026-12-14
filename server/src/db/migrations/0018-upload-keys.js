// photos.upload_key: the browser's own id for a photo it sends. One that is sent again, because the answer was lost on the
// way, is answered with the photo that was already stored.

const INDEX = ['space_id', 'created_by', 'upload_key'];

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('photos', 'upload_key', { type: Sequelize.UUID, allowNull: true });
  await queryInterface.addIndex('photos', INDEX, { unique: true });
}

// DROP COLUMN rather than removeColumn, which loses the table's indexes and ON DELETE rules on SQLite (see 0009).
export async function down({ queryInterface }) {
  await queryInterface.removeIndex('photos', INDEX);
  await queryInterface.sequelize.query('ALTER TABLE "photos" DROP COLUMN "upload_key"');
}
