// memory_versions: what a memory said before an edit changed its words, kept for 30 days, so an edit (a partner's
// too) can be undone. replaced_by: who made the edit. Not tied to the user's row: a deleted account leaves the id.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.createTable('memory_versions', {
    id: { type: Sequelize.UUID, primaryKey: true },
    memory_id: {
      type: Sequelize.UUID,
      allowNull: false,
      references: { model: 'memories', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    title: { type: Sequelize.STRING(120), allowNull: false },
    date: { type: Sequelize.DATEONLY, allowNull: false },
    mood: { type: Sequelize.STRING(16), allowNull: false },
    text: { type: Sequelize.TEXT, allowNull: false },
    place: { type: Sequelize.STRING(120), allowNull: true },
    replaced_by: { type: Sequelize.UUID, allowNull: true },
    replaced_at: { type: Sequelize.DATE, allowNull: false },
  });
  await queryInterface.addIndex('memory_versions', ['memory_id', 'replaced_at']);
  await queryInterface.addIndex('memory_versions', ['replaced_at']);
}

export async function down({ queryInterface }) {
  await queryInterface.dropTable('memory_versions');
}
