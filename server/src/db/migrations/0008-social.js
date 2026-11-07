// The social layer. Every space (personal or couple) can have a profile: a handle, a name, a bio and an avatar.
// Profiles follow and block each other; memories get a visibility (private by default, then link or public),
// likes and comments; stories last 24 hours; tags wait for the tagged profile's approval; notifications.
// photos.purpose tells memory photos from story photos and avatars (only staged memory photos expire).

const id = (Sequelize) => ({ type: Sequelize.UUID, primaryKey: true });
const createdAt = (Sequelize) => ({ type: Sequelize.DATE, allowNull: false });
const ref = (Sequelize, table, { allowNull = false, onDelete = 'CASCADE', primaryKey = false } = {}) => ({
  type: Sequelize.UUID,
  allowNull,
  primaryKey,
  references: { model: table, key: 'id' },
  onDelete,
  onUpdate: 'CASCADE',
});

export async function up({ queryInterface, Sequelize }) {
  await queryInterface.createTable('profiles', {
    id: id(Sequelize),
    space_id: { ...ref(Sequelize, 'spaces'), unique: true },
    handle: { type: Sequelize.STRING(30), allowNull: false, unique: true },
    display_name: { type: Sequelize.STRING(60), allowNull: false },
    bio: { type: Sequelize.STRING(160), allowNull: false, defaultValue: '' },
    avatar_photo_id: ref(Sequelize, 'photos', { allowNull: true, onDelete: 'SET NULL' }),
    visibility: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'private' },
    created_at: createdAt(Sequelize),
    updated_at: createdAt(Sequelize),
  });

  await queryInterface.createTable('follows', {
    follower_profile_id: ref(Sequelize, 'profiles', { primaryKey: true }),
    followee_profile_id: ref(Sequelize, 'profiles', { primaryKey: true }),
    created_at: createdAt(Sequelize),
  });
  await queryInterface.addIndex('follows', ['followee_profile_id']);

  await queryInterface.createTable('blocks', {
    blocker_profile_id: ref(Sequelize, 'profiles', { primaryKey: true }),
    blocked_profile_id: ref(Sequelize, 'profiles', { primaryKey: true }),
    created_at: createdAt(Sequelize),
  });
  await queryInterface.addIndex('blocks', ['blocked_profile_id']);

  await queryInterface.addColumn('memories', 'visibility', {
    type: Sequelize.STRING(10),
    allowNull: false,
    defaultValue: 'private',
  });
  await queryInterface.addColumn('memories', 'published_at', { type: Sequelize.DATE, allowNull: true });
  await queryInterface.addIndex('memories', ['visibility', 'published_at']);

  await queryInterface.createTable('memory_likes', {
    profile_id: ref(Sequelize, 'profiles', { primaryKey: true }),
    memory_id: ref(Sequelize, 'memories', { primaryKey: true }),
    created_at: createdAt(Sequelize),
  });
  await queryInterface.addIndex('memory_likes', ['memory_id']);

  await queryInterface.createTable('memory_comments', {
    id: id(Sequelize),
    memory_id: ref(Sequelize, 'memories'),
    profile_id: ref(Sequelize, 'profiles'),
    text: { type: Sequelize.STRING(500), allowNull: false },
    created_at: createdAt(Sequelize),
    updated_at: createdAt(Sequelize),
  });
  await queryInterface.addIndex('memory_comments', ['memory_id']);

  await queryInterface.createTable('stories', {
    id: id(Sequelize),
    profile_id: ref(Sequelize, 'profiles'),
    created_by: ref(Sequelize, 'users', { allowNull: true, onDelete: 'SET NULL' }),
    kind: { type: Sequelize.STRING(10), allowNull: false },
    text: { type: Sequelize.STRING(300), allowNull: false, defaultValue: '' },
    background: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'rose' },
    ref_profile_id: ref(Sequelize, 'profiles', { allowNull: true }),
    ref_memory_id: ref(Sequelize, 'memories', { allowNull: true }),
    visibility: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'private' },
    expires_at: { type: Sequelize.DATE, allowNull: false },
    created_at: createdAt(Sequelize),
    updated_at: createdAt(Sequelize),
  });
  await queryInterface.addIndex('stories', ['profile_id', 'expires_at']);

  await queryInterface.createTable('story_views', {
    story_id: ref(Sequelize, 'stories', { primaryKey: true }),
    profile_id: ref(Sequelize, 'profiles', { primaryKey: true }),
    created_at: createdAt(Sequelize),
  });

  await queryInterface.createTable('tags', {
    id: id(Sequelize),
    subject_type: { type: Sequelize.STRING(10), allowNull: false },
    subject_id: { type: Sequelize.UUID, allowNull: false },
    profile_id: ref(Sequelize, 'profiles'),
    tagged_by_profile_id: ref(Sequelize, 'profiles'),
    status: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'pending' },
    created_at: createdAt(Sequelize),
    updated_at: createdAt(Sequelize),
  });
  await queryInterface.addIndex('tags', ['subject_type', 'subject_id', 'profile_id'], { unique: true });
  await queryInterface.addIndex('tags', ['profile_id', 'status']);

  await queryInterface.createTable('notifications', {
    id: id(Sequelize),
    recipient_profile_id: ref(Sequelize, 'profiles'),
    actor_profile_id: ref(Sequelize, 'profiles'),
    type: { type: Sequelize.STRING(20), allowNull: false },
    memory_id: ref(Sequelize, 'memories', { allowNull: true }),
    story_id: ref(Sequelize, 'stories', { allowNull: true }),
    tag_id: ref(Sequelize, 'tags', { allowNull: true }),
    text: { type: Sequelize.STRING(140), allowNull: true },
    read_at: { type: Sequelize.DATE, allowNull: true },
    created_at: createdAt(Sequelize),
  });
  await queryInterface.addIndex('notifications', ['recipient_profile_id', 'created_at']);

  await queryInterface.addColumn('photos', 'purpose', {
    type: Sequelize.STRING(10),
    allowNull: false,
    defaultValue: 'memory',
  });
  await queryInterface.addColumn('photos', 'story_id', ref(Sequelize, 'stories', { allowNull: true }));
}

export async function down({ queryInterface }) {
  await queryInterface.removeColumn('photos', 'story_id');
  await queryInterface.removeColumn('photos', 'purpose');
  for (const table of ['notifications', 'tags', 'story_views', 'stories', 'memory_comments', 'memory_likes']) {
    await queryInterface.dropTable(table);
  }
  await queryInterface.removeIndex('memories', ['visibility', 'published_at']);
  await queryInterface.removeColumn('memories', 'published_at');
  await queryInterface.removeColumn('memories', 'visibility');
  for (const table of ['blocks', 'follows', 'profiles']) await queryInterface.dropTable(table);
}
