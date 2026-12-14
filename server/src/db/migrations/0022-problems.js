// "דיווח על בעיה": what someone wrote about a problem with the app, and the details they let go with it (JSON). Nothing
// says who wrote. One that was dealt with is deleted.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.createTable('problems', {
    id: { type: Sequelize.UUID, primaryKey: true },
    text: { type: Sequelize.STRING(1000), allowNull: false },
    details: { type: Sequelize.TEXT, allowNull: false, defaultValue: '{}' },
    created_at: { type: Sequelize.DATE, allowNull: false },
  });
}

export async function down({ queryInterface }) {
  await queryInterface.dropTable('problems');
}
