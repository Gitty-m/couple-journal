// users.token_version: raising it ends every session the user has open (see utils/jwt.js).
// Sessions from before this migration carry no version and count as 0, so nobody is signed out by it.

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('users', 'token_version', {
    type: Sequelize.INTEGER,
    allowNull: false,
    defaultValue: 0,
  });
}

export async function down({ queryInterface }) {
  await queryInterface.sequelize.query('ALTER TABLE "users" DROP COLUMN "token_version"');
}
