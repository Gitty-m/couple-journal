// photos.bytes: how much room a photo takes on the disk (the image and its preview), for the storage quota.
// Unknown (null) for photos stored until now: they count as nothing until `npm run photos:reprocess -- --yes` fills it.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('photos', 'bytes', { type: Sequelize.INTEGER, allowNull: true });
}

export async function down({ queryInterface }) {
  await queryInterface.sequelize.query('ALTER TABLE "photos" DROP COLUMN "bytes"');
}
