// Couple-wide facts live in the couple space:
// - spaces.relationship_start: when the couple got together (shared by both partners).
// - Birthdays, anniversaries and "met" dates move from partners' personal spaces into their active couple space.
// Couples paired before this migration get the earliest date either partner entered,
// and their couple dates are moved over unless the couple space already has the same type + date.

const COUPLE_EVENT_TYPES = "('anniversary', 'birthday', 'met')";

// The active couple space of the user who owns the personal space `personal_space_id`.
const coupleOfPersonal = (personalSpaceId) => `
  SELECT c.id FROM spaces c
  JOIN space_members cm ON cm.space_id = c.id
  JOIN space_members pm ON pm.user_id = cm.user_id
  WHERE pm.space_id = ${personalSpaceId} AND c.type = 'couple' AND c.ended_at IS NULL`;

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.addColumn('spaces', 'relationship_start', { type: Sequelize.DATEONLY, allowNull: true });

  await queryInterface.sequelize.query(`
    UPDATE spaces SET relationship_start = (
      SELECT MIN(u.relationship_start) FROM space_members m JOIN users u ON u.id = m.user_id
      WHERE m.space_id = spaces.id
    )
    WHERE type = 'couple'`);

  await queryInterface.sequelize.query(`
    UPDATE events SET space_id = (${coupleOfPersonal('events.space_id')})
    WHERE type IN ${COUPLE_EVENT_TYPES}
      AND space_id IN (SELECT id FROM spaces WHERE type = 'personal')
      AND EXISTS (${coupleOfPersonal('events.space_id')})
      AND NOT EXISTS (
        SELECT 1 FROM events d
        WHERE d.space_id = (${coupleOfPersonal('events.space_id')}) AND d.type = events.type AND d.date = events.date
      )`);
}

// Events stay in the couple space on rollback; only the shared date column is dropped.
export async function down({ queryInterface }) {
  await queryInterface.removeColumn('spaces', 'relationship_start');
}
