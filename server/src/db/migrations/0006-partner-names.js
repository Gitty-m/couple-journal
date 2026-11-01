// Couples paired before names were filled in on pairing: a partner without a name gets the name
// the other partner entered for them ("בן/בת הזוג") before they connected.

const nameFromPartner = `
  SELECT o.partner_name FROM space_members me
  JOIN spaces s ON s.id = me.space_id AND s.type = 'couple' AND s.ended_at IS NULL
  JOIN space_members om ON om.space_id = s.id AND om.user_id <> me.user_id
  JOIN users o ON o.id = om.user_id
  WHERE me.user_id = users.id AND o.partner_name IS NOT NULL`;

export async function up({ queryInterface }) {
  await queryInterface.sequelize.query(`
    UPDATE users SET name = (${nameFromPartner})
    WHERE name IS NULL AND EXISTS (${nameFromPartner})`);
}

// Filled-in names can't be told apart from names users typed themselves, so they're kept.
export async function down() {}
