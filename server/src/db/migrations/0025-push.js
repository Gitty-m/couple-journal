// Reminders on the phone (Web Push), each one off until its owner turns it on in the settings.
// push_subscriptions: one row for each browser that said yes; it is the browser's own address at its push service
// (Google, Apple, Mozilla, Microsoft) and its two keys. It goes with the session that made it: signed out, it stops.
// app_settings: the server's own values, here the key reminders are signed with. In the database, so a backup keeps
// it and phones that said yes keep working after a restore.
// sent_reminders: which reminder already went to whom, so each goes once.

const ref = (model, onDelete) => ({ references: { model, key: 'id' }, onDelete, onUpdate: 'CASCADE' });

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.createTable('push_subscriptions', {
    id: { type: Sequelize.UUID, primaryKey: true },
    user_id: { type: Sequelize.UUID, allowNull: false, ...ref('users', 'CASCADE') },
    endpoint: { type: Sequelize.STRING(1000), allowNull: false, unique: true },
    p256dh: { type: Sequelize.STRING(100), allowNull: false },
    auth: { type: Sequelize.STRING(40), allowNull: false },
    session_id: { type: Sequelize.UUID, allowNull: true },
    session_expires_at: { type: Sequelize.DATE, allowNull: true },
    token_version: { type: Sequelize.INTEGER, allowNull: false },
    created_at: { type: Sequelize.DATE, allowNull: false },
    updated_at: { type: Sequelize.DATE, allowNull: false },
  });
  await queryInterface.addIndex('push_subscriptions', ['user_id']);

  await queryInterface.createTable('app_settings', {
    name: { type: Sequelize.STRING(40), primaryKey: true },
    value: { type: Sequelize.TEXT, allowNull: false },
  });

  await queryInterface.createTable('sent_reminders', {
    key: { type: Sequelize.STRING(200), primaryKey: true },
    sent_at: { type: Sequelize.DATE, allowNull: false },
  });
  await queryInterface.addIndex('sent_reminders', ['sent_at']);
}

export async function down({ queryInterface }) {
  await queryInterface.dropTable('sent_reminders');
  await queryInterface.dropTable('app_settings');
  await queryInterface.dropTable('push_subscriptions');
}
