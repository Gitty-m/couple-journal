// Which version of a memory or an event a form was opened on, so two people editing at once don't overwrite each other.

const EDITABLE = ['memories', 'events'];

export async function up({ queryInterface, Sequelize }) {
  for (const table of EDITABLE) {
    await queryInterface.addColumn(table, 'revision', { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 });
  }
}

// DROP COLUMN rather than removeColumn, which loses the table's indexes and ON DELETE rules on SQLite (see 0009).
export async function down({ queryInterface }) {
  for (const table of EDITABLE) await queryInterface.sequelize.query(`ALTER TABLE "${table}" DROP COLUMN "revision"`);
}
