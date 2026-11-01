// Baseline: the schema that sequelize.sync() created before migrations were introduced.
// Databases that already have these tables skip the create.

const timestamps = (Sequelize) => ({
  created_at: { type: Sequelize.DATE, allowNull: false },
  updated_at: { type: Sequelize.DATE, allowNull: false },
});

const userRef = (Sequelize) => ({
  type: Sequelize.UUID,
  allowNull: false,
  references: { model: 'users', key: 'id' },
  onDelete: 'CASCADE',
  onUpdate: 'CASCADE',
});

export async function up({ queryInterface, Sequelize }) {
  const existing = await queryInterface.showAllTables();
  if (existing.includes('users')) return;

  await queryInterface.createTable('users', {
    id: { type: Sequelize.UUID, primaryKey: true },
    email: { type: Sequelize.STRING(254), allowNull: false, unique: true },
    password_hash: { type: Sequelize.STRING, allowNull: true },
    google_id: { type: Sequelize.STRING, allowNull: true, unique: true },
    name: { type: Sequelize.STRING(50), allowNull: true },
    partner_name: { type: Sequelize.STRING(50), allowNull: true },
    relationship_start: { type: Sequelize.DATEONLY, allowNull: true },
    avatar_url: { type: Sequelize.STRING(500), allowNull: true },
    ...timestamps(Sequelize),
  });

  await queryInterface.createTable('events', {
    id: { type: Sequelize.UUID, primaryKey: true },
    user_id: userRef(Sequelize),
    type: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'other' },
    title: { type: Sequelize.STRING(100), allowNull: false },
    date: { type: Sequelize.DATEONLY, allowNull: false },
    yearly: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
    notes: { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
    ...timestamps(Sequelize),
  });
  await queryInterface.addIndex('events', ['user_id']);

  await queryInterface.createTable('memories', {
    id: { type: Sequelize.UUID, primaryKey: true },
    user_id: userRef(Sequelize),
    title: { type: Sequelize.STRING(120), allowNull: false },
    date: { type: Sequelize.DATEONLY, allowNull: false },
    mood: { type: Sequelize.STRING(16), allowNull: false, defaultValue: '❤️' },
    text: { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
    ...timestamps(Sequelize),
  });
  await queryInterface.addIndex('memories', ['user_id']);

  await queryInterface.createTable('ideas', {
    id: { type: Sequelize.UUID, primaryKey: true },
    user_id: userRef(Sequelize),
    category: { type: Sequelize.STRING(20), allowNull: false },
    text: { type: Sequelize.STRING(500), allowNull: false },
    ...timestamps(Sequelize),
  });
  await queryInterface.addIndex('ideas', ['user_id', 'category']);
}

export async function down({ queryInterface }) {
  for (const table of ['ideas', 'memories', 'events', 'users']) {
    await queryInterface.dropTable(table);
  }
}
