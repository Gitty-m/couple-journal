// Comments get replies and likes. A reply belongs to a top-level comment (parent_id), one level deep like most
// social apps, and goes when its comment goes. comment_likes: one per profile and comment.
// notifications.comment_id: the comment a notification is about, so it goes when the comment is deleted.

const commentRef = (Sequelize, { primaryKey = false } = {}) => ({
  type: Sequelize.UUID,
  allowNull: primaryKey ? false : true,
  primaryKey,
  references: { model: 'memory_comments', key: 'id' },
  onDelete: 'CASCADE',
  onUpdate: 'CASCADE',
});

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('memory_comments', 'parent_id', commentRef(Sequelize));
  await queryInterface.addIndex('memory_comments', ['parent_id']);

  await queryInterface.createTable('comment_likes', {
    profile_id: {
      type: Sequelize.UUID,
      allowNull: false,
      primaryKey: true,
      references: { model: 'profiles', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    comment_id: commentRef(Sequelize, { primaryKey: true }),
    created_at: { type: Sequelize.DATE, allowNull: false },
  });
  await queryInterface.addIndex('comment_likes', ['comment_id']);

  await queryInterface.addColumn('notifications', 'comment_id', commentRef(Sequelize));
}

// DROP COLUMN rather than removeColumn: on SQLite, removeColumn rebuilds the table and loses its indexes
// and ON DELETE rules.
export async function down({ queryInterface }) {
  await queryInterface.dropTable('comment_likes');
  await queryInterface.sequelize.query('ALTER TABLE "notifications" DROP COLUMN "comment_id"');
  await queryInterface.removeIndex('memory_comments', ['parent_id']);
  await queryInterface.sequelize.query('ALTER TABLE "memory_comments" DROP COLUMN "parent_id"');
}
