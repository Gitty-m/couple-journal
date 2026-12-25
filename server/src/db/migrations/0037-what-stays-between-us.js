// What was written in a smaller circle stays in it when a memory reaches a wider one:
// - memory_versions.space_id: the journal the memory was in when it said that. Its members only are shown it, so sharing
//   a personal memory doesn't bring along what it said before.
// - memory_comments.only_space_id: a comment by a member while the memory was private. Only that journal's members see
//   it, also when the memory is opened to others later. Null: whoever sees the memory sees it.
// - Photos and recordings taken out of a memory before it was shared go back to its writer's own trash.
// Versions, photos and comments that are already there are sorted by when the memory was last shared or published.

const WRITER = 'SELECT s.id FROM spaces s JOIN space_members sm ON sm.space_id = s.id';
const personalOf = (user) => `(${WRITER} WHERE s.type = 'personal' AND sm.user_id = ${user} LIMIT 1)`;
const sharedAt = (memory) =>
  `(SELECT um.at FROM user_memories um WHERE um.kind = 'shared' AND um.memory_id = ${memory}.id AND um.user_id = ${memory}.created_by)`;

export async function up({ queryInterface, Sequelize }) {
  const uuid = { type: Sequelize.UUID, allowNull: true };
  await queryInterface.addColumn('memory_versions', 'space_id', uuid);
  await queryInterface.addColumn('memory_comments', 'only_space_id', uuid);
  const run = (sql) => queryInterface.sequelize.query(sql);
  // SQLite keeps a moment as text. Compared as a moment, what was written in another time zone's hour is in its place too.
  const moment = (at) => (queryInterface.sequelize.getDialect() === 'sqlite' ? `julianday(${at})` : at);

  // Written before the memory reached the couple journal: its writer's own
  const beforeSharing = (table, at) =>
    `EXISTS (SELECT 1 FROM memories m JOIN spaces c ON c.id = m.space_id
       WHERE m.id = ${table} AND c.type = 'couple' AND ${moment(at)} < ${moment(sharedAt('m'))})`;
  const writersOwn = (id) => `(SELECT ${personalOf('m.created_by')} FROM memories m WHERE m.id = ${id})`;

  await run(
    'UPDATE memory_versions SET space_id = (SELECT m.space_id FROM memories m WHERE m.id = memory_versions.memory_id)',
  );
  await run(
    `UPDATE memory_versions SET space_id = COALESCE(${writersOwn('memory_versions.memory_id')}, space_id)
       WHERE ${beforeSharing('memory_versions.memory_id', 'memory_versions.replaced_at')}`,
  );
  for (const table of ['photos', 'memory_media'])
    await run(
      `UPDATE ${table} SET space_id = COALESCE(${writersOwn(`${table}.removed_from_memory_id`)}, space_id)
         WHERE removed_at IS NOT NULL AND created_by = removed_by
         AND ${beforeSharing(`${table}.removed_from_memory_id`, `${table}.removed_at`)}`,
    );
  const openedAt = `COALESCE(
    (SELECT MAX(um.at) FROM user_memories um WHERE um.kind = 'published' AND um.memory_id = m.id), m.published_at)`;
  await run(
    `UPDATE memory_comments SET only_space_id = (SELECT m.space_id FROM memories m WHERE m.id = memory_comments.memory_id)
       WHERE EXISTS (SELECT 1 FROM memories m WHERE m.id = memory_comments.memory_id
         AND (memory_comments.profile_id IN (SELECT p.id FROM profiles p WHERE p.space_id = m.space_id)
           OR memory_comments.written_by IN (SELECT sm.user_id FROM space_members sm WHERE sm.space_id = m.space_id))
         AND (m.visibility = 'private' OR ${moment('memory_comments.created_at')} < ${moment(openedAt)}))`,
  );
}

// DROP COLUMN rather than removeColumn: on SQLite, removeColumn rebuilds the table and loses its indexes.
export async function down({ queryInterface }) {
  const run = (sql) => queryInterface.sequelize.query(sql);
  for (const table of ['photos', 'memory_media'])
    await run(
      `UPDATE ${table} SET space_id = COALESCE(
         (SELECT m.space_id FROM memories m WHERE m.id = ${table}.removed_from_memory_id), space_id)
         WHERE removed_at IS NOT NULL`,
    );
  await run('ALTER TABLE "memory_comments" DROP COLUMN "only_space_id"');
  await run('ALTER TABLE "memory_versions" DROP COLUMN "space_id"');
}
