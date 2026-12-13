// Reports of content in the community, and hiding what was reported. reports: one per profile and target; they keep
// no copy of the content. hidden_at: when the person who runs the server hid it from everyone but its space's members.

const HIDEABLE = ['memories', 'memory_comments', 'stories', 'profiles'];

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.createTable('reports', {
    id: { type: Sequelize.UUID, primaryKey: true },
    reporter_profile_id: {
      type: Sequelize.UUID,
      allowNull: false,
      references: { model: 'profiles', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    target_type: { type: Sequelize.STRING(10), allowNull: false },
    target_id: { type: Sequelize.UUID, allowNull: false },
    reason: { type: Sequelize.STRING(20), allowNull: false },
    note: { type: Sequelize.STRING(500), allowNull: false, defaultValue: '' },
    status: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'open' },
    created_at: { type: Sequelize.DATE, allowNull: false },
    handled_at: { type: Sequelize.DATE, allowNull: true },
  });
  await queryInterface.addIndex('reports', ['reporter_profile_id', 'target_type', 'target_id'], { unique: true });
  await queryInterface.addIndex('reports', ['status']);
  for (const table of HIDEABLE)
    await queryInterface.addColumn(table, 'hidden_at', { type: Sequelize.DATE, allowNull: true });
}

// DROP COLUMN rather than removeColumn, which loses the table's indexes and ON DELETE rules on SQLite (see 0009).
export async function down({ queryInterface }) {
  for (const table of HIDEABLE) await queryInterface.sequelize.query(`ALTER TABLE "${table}" DROP COLUMN "hidden_at"`);
  await queryInterface.dropTable('reports');
}
