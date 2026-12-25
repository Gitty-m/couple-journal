// memory_media: a memory's voice recordings and videos. Each file is kept as it came, under uploads/media/<id>,
// and served only to the journal's members, never to the community. Uploaded first (memory_id null, "staged"),
// then saved into a memory, like photos.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.createTable('memory_media', {
    id: { type: Sequelize.UUID, primaryKey: true },
    space_id: {
      type: Sequelize.UUID,
      allowNull: false,
      references: { model: 'spaces', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    memory_id: {
      type: Sequelize.UUID,
      allowNull: true,
      references: { model: 'memories', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    created_by: {
      type: Sequelize.UUID,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    },
    kind: { type: Sequelize.STRING(8), allowNull: false },
    mime: { type: Sequelize.STRING(40), allowNull: false },
    bytes: { type: Sequelize.INTEGER, allowNull: false },
    position: { type: Sequelize.INTEGER, allowNull: true },
    created_at: { type: Sequelize.DATE, allowNull: false },
    updated_at: { type: Sequelize.DATE, allowNull: false },
  });
  await queryInterface.addIndex('memory_media', ['space_id']);
  await queryInterface.addIndex('memory_media', ['memory_id']);
}

export async function down({ queryInterface }) {
  await queryInterface.dropTable('memory_media');
}
