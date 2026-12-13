// photos.position: a photo's place in its memory, as the user chose (0 is the cover). Until now the order was by when
// each was taken, so the photos already in memories keep exactly that order.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('photos', 'position', { type: Sequelize.INTEGER, allowNull: true });
  await queryInterface.sequelize.query(`
    UPDATE photos SET position = ordered.place
    FROM (
      SELECT id, ROW_NUMBER() OVER (PARTITION BY memory_id ORDER BY taken_at, created_at) - 1 AS place
      FROM photos WHERE memory_id IS NOT NULL
    ) AS ordered
    WHERE ordered.id = photos.id
  `);
}

export async function down({ queryInterface }) {
  await queryInterface.sequelize.query('ALTER TABLE "photos" DROP COLUMN "position"');
}
