// The question of the day in a couple journal: each member's answer, by day (Israel's date) and question (its index in
// data/coupleQuestions.js). One answer per member a day. A deleted account takes its answers along.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.createTable('couple_answers', {
    id: { type: Sequelize.UUID, primaryKey: true },
    space_id: {
      type: Sequelize.UUID,
      allowNull: false,
      references: { model: 'spaces', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    user_id: {
      type: Sequelize.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    day: { type: Sequelize.DATEONLY, allowNull: false },
    question: { type: Sequelize.INTEGER, allowNull: false },
    text: { type: Sequelize.TEXT, allowNull: false },
    created_at: { type: Sequelize.DATE, allowNull: false },
    updated_at: { type: Sequelize.DATE, allowNull: false },
  });
  await queryInterface.addIndex('couple_answers', ['space_id', 'day', 'user_id'], { unique: true });
  await queryInterface.addIndex('couple_answers', ['user_id']);
}

export async function down({ queryInterface }) {
  await queryInterface.dropTable('couple_answers');
}
