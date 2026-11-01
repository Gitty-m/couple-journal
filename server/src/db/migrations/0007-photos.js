// Photos: uploaded images that belong to a space and, once imported, to a memory.
// taken_on is the local calendar day the camera recorded; taken_at keeps the exact moment for grouping.
// memories.place: where a memory happened (filled in by the photo import, editable by hand).

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('memories', 'place', { type: Sequelize.STRING(120), allowNull: true });

  await queryInterface.createTable('photos', {
    id: { type: Sequelize.UUID, primaryKey: true },
    space_id: {
      type: Sequelize.UUID,
      allowNull: false,
      references: { model: 'spaces', key: 'id' },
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
    memory_id: {
      type: Sequelize.UUID,
      allowNull: true,
      references: { model: 'memories', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    width: { type: Sequelize.INTEGER, allowNull: true },
    height: { type: Sequelize.INTEGER, allowNull: true },
    taken_at: { type: Sequelize.DATE, allowNull: true },
    taken_on: { type: Sequelize.DATEONLY, allowNull: true },
    latitude: { type: Sequelize.DOUBLE, allowNull: true },
    longitude: { type: Sequelize.DOUBLE, allowNull: true },
    created_at: { type: Sequelize.DATE, allowNull: false },
    updated_at: { type: Sequelize.DATE, allowNull: false },
  });
  await queryInterface.addIndex('photos', ['space_id']);
  await queryInterface.addIndex('photos', ['memory_id']);
}

export async function down({ queryInterface }) {
  await queryInterface.dropTable('photos');
  await queryInterface.removeColumn('memories', 'place');
}
