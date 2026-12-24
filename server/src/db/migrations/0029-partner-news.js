// What the partner added since a member last looked: space_members.seen_at (null until the first look), and per
// browser whether it wants a notice when the partner adds something: push_subscriptions.partner_news (off by default).

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('space_members', 'seen_at', { type: Sequelize.DATE, allowNull: true });
  await queryInterface.addColumn('push_subscriptions', 'partner_news', {
    type: Sequelize.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  });
}

// DROP COLUMN rather than removeColumn, which loses the table's indexes and ON DELETE rules on SQLite (see 0009).
export async function down({ queryInterface }) {
  await queryInterface.sequelize.query('ALTER TABLE "push_subscriptions" DROP COLUMN "partner_news"');
  await queryInterface.sequelize.query('ALTER TABLE "space_members" DROP COLUMN "seen_at"');
}
