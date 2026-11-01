// Moves events, memories and ideas from user ownership into spaces:
// user_id becomes created_by, and every row gets the space_id of its creator's personal space.
// Tables are rebuilt (create new → copy → swap) so the change behaves the same on SQLite and Postgres.

const ref = (Sequelize, model, { allowNull = false, onDelete = 'CASCADE' } = {}) => ({
  type: Sequelize.UUID,
  allowNull,
  references: { model, key: 'id' },
  onDelete,
  onUpdate: 'CASCADE',
});

const timestamps = (Sequelize) => ({
  created_at: { type: Sequelize.DATE, allowNull: false },
  updated_at: { type: Sequelize.DATE, allowNull: false },
});

const TABLES = {
  events: {
    columns: (Sequelize) => ({
      type: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'other' },
      title: { type: Sequelize.STRING(100), allowNull: false },
      date: { type: Sequelize.DATEONLY, allowNull: false },
      yearly: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      notes: { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
    }),
    spaceIndex: ['space_id'],
    userIndex: ['user_id'],
  },
  memories: {
    columns: (Sequelize) => ({
      title: { type: Sequelize.STRING(120), allowNull: false },
      date: { type: Sequelize.DATEONLY, allowNull: false },
      mood: { type: Sequelize.STRING(16), allowNull: false, defaultValue: '❤️' },
      text: { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
    }),
    spaceIndex: ['space_id'],
    userIndex: ['user_id'],
  },
  ideas: {
    columns: (Sequelize) => ({
      category: { type: Sequelize.STRING(20), allowNull: false },
      text: { type: Sequelize.STRING(500), allowNull: false },
    }),
    spaceIndex: ['space_id', 'category'],
    userIndex: ['user_id', 'category'],
  },
};

const dataColumns = (table, Sequelize) => Object.keys(TABLES[table].columns(Sequelize));

/** Creates `${table}_next` with `ownerColumns`, copies rows with `selectSql`, then swaps it in. */
async function rebuild({ queryInterface, Sequelize }, table, ownerColumns, selectSql, index) {
  const next = `${table}_next`;
  await queryInterface.createTable(next, {
    id: { type: Sequelize.UUID, primaryKey: true },
    ...ownerColumns,
  });
  await queryInterface.sequelize.query(`INSERT INTO ${next} ${selectSql}`);
  await queryInterface.dropTable(table);
  await queryInterface.renameTable(next, table);
  await queryInterface.addIndex(table, index);
}

export async function up({ queryInterface, Sequelize }) {
  for (const [table, def] of Object.entries(TABLES)) {
    const cols = dataColumns(table, Sequelize);
    const list = ['id', 'space_id', 'created_by', ...cols, 'created_at', 'updated_at'];
    const select = ['t.id', 's.id', 't.user_id', ...cols.map((c) => `t.${c}`), 't.created_at', 't.updated_at'];

    await rebuild(
      { queryInterface, Sequelize },
      table,
      {
        space_id: ref(Sequelize, 'spaces'),
        created_by: ref(Sequelize, 'users', { allowNull: true, onDelete: 'SET NULL' }),
        ...def.columns(Sequelize),
        ...timestamps(Sequelize),
      },
      `(${list.join(', ')})
       SELECT ${select.join(', ')}
       FROM ${table} t
       JOIN space_members m ON m.user_id = t.user_id
       JOIN spaces s ON s.id = m.space_id AND s.type = 'personal'`,
      def.spaceIndex,
    );
  }
}

/** Reverts to user ownership. Rows lose their space; the creator becomes the owner. */
export async function down({ queryInterface, Sequelize }) {
  for (const [table, def] of Object.entries(TABLES)) {
    const cols = dataColumns(table, Sequelize);
    const list = ['id', 'user_id', ...cols, 'created_at', 'updated_at'];

    await rebuild(
      { queryInterface, Sequelize },
      table,
      {
        user_id: ref(Sequelize, 'users'),
        ...def.columns(Sequelize),
        ...timestamps(Sequelize),
      },
      `(${list.join(', ')}) SELECT ${list.map((c) => (c === 'user_id' ? 'created_by' : c)).join(', ')}
       FROM ${table} WHERE created_by IS NOT NULL`,
      def.userIndex,
    );
  }
}
