// "הפעילות שלי": what each user viewed, saved and shared, for them alone (user_memories). users.keep_views switches
// the views off. memory_likes.user_id: who pressed. A couple's profile likes for both, so who pressed on the likes it
// already has isn't known, and stays empty; a personal one has only its owner.

const ref = (model, onDelete) => ({ references: { model, key: 'id' }, onDelete, onUpdate: 'CASCADE' });

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.createTable('user_memories', {
    user_id: { type: Sequelize.UUID, allowNull: false, primaryKey: true, ...ref('users', 'CASCADE') },
    kind: { type: Sequelize.STRING(10), allowNull: false, primaryKey: true },
    memory_id: { type: Sequelize.UUID, allowNull: false, primaryKey: true, ...ref('memories', 'CASCADE') },
    at: { type: Sequelize.DATE, allowNull: false },
  });
  await queryInterface.addIndex('user_memories', ['memory_id']);

  await queryInterface.addColumn('memory_likes', 'user_id', {
    type: Sequelize.UUID,
    allowNull: true,
    ...ref('users', 'SET NULL'),
  });
  await queryInterface.addIndex('memory_likes', ['user_id']);
  await queryInterface.sequelize.query(`
    UPDATE memory_likes SET user_id = (
      SELECT space_members.user_id FROM profiles
      JOIN spaces ON spaces.id = profiles.space_id AND spaces.type = 'personal'
      JOIN space_members ON space_members.space_id = spaces.id
      WHERE profiles.id = memory_likes.profile_id
    )`);

  await queryInterface.addColumn('users', 'keep_views', {
    type: Sequelize.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  });
}

// DROP COLUMN rather than removeColumn, which loses the table's indexes and ON DELETE rules on SQLite (see 0009).
export async function down({ queryInterface }) {
  await queryInterface.sequelize.query('ALTER TABLE "users" DROP COLUMN "keep_views"');
  await queryInterface.removeIndex('memory_likes', ['user_id']);
  await queryInterface.sequelize.query('ALTER TABLE "memory_likes" DROP COLUMN "user_id"');
  await queryInterface.dropTable('user_memories');
}
