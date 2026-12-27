import { sequelize } from '../config/database.js';
import { User } from './User.js';
import { Space } from './Space.js';
import { SpaceMember } from './SpaceMember.js';
import { CoupleInvite } from './CoupleInvite.js';
import { Event } from './Event.js';
import { Memory } from './Memory.js';
import { Idea } from './Idea.js';
import { Photo } from './Photo.js';
import { Profile } from './Profile.js';
import { Follow } from './Follow.js';
import { Block } from './Block.js';
import { MemoryLike } from './MemoryLike.js';
import { UserMemory } from './UserMemory.js';
import { MemoryComment } from './MemoryComment.js';
import { CommentLike } from './CommentLike.js';
import { Story } from './Story.js';
import { StoryView } from './StoryView.js';
import { Tag } from './Tag.js';
import { Notification } from './Notification.js';
import { Report } from './Report.js';
import { Problem } from './Problem.js';
import { EndedSession } from './EndedSession.js';
import { PushSubscription } from './PushSubscription.js';
import { AppSetting } from './AppSetting.js';
import { SentReminder } from './SentReminder.js';
import { MemoryVersion } from './MemoryVersion.js';
import { CoupleAnswer } from './CoupleAnswer.js';
import { OpenSession } from './OpenSession.js';
import { MemoryMedia } from './MemoryMedia.js';

// Membership: users ↔ spaces
Space.belongsToMany(User, { through: SpaceMember, foreignKey: 'spaceId', otherKey: 'userId', as: 'members' });
User.belongsToMany(Space, { through: SpaceMember, foreignKey: 'userId', otherKey: 'spaceId', as: 'spaces' });
Space.hasMany(SpaceMember, { foreignKey: 'spaceId', onDelete: 'CASCADE' });
SpaceMember.belongsTo(Space, { foreignKey: 'spaceId' });
SpaceMember.belongsTo(User, { foreignKey: 'userId' });

// Content: belongs to a space, remembers who created it
for (const model of [Event, Memory, Idea]) {
  Space.hasMany(model, { foreignKey: { name: 'spaceId', allowNull: false }, onDelete: 'CASCADE' });
  model.belongsTo(Space, { foreignKey: { name: 'spaceId', allowNull: false } });
  model.belongsTo(User, { foreignKey: 'createdBy', as: 'creator', onDelete: 'SET NULL' });
}

// The trash shows who deleted each
for (const model of [Event, Memory, Idea]) {
  model.belongsTo(User, { foreignKey: 'deletedBy', as: 'deleter', onDelete: 'SET NULL' });
}

// The event a memory was written from
Memory.belongsTo(Event, { foreignKey: 'eventId', onDelete: 'SET NULL' });

// Photos: belong to a space; attached to a memory once an import is saved, to a story, or used as an avatar
Space.hasMany(Photo, { foreignKey: { name: 'spaceId', allowNull: false }, onDelete: 'CASCADE' });
Photo.belongsTo(Space, { foreignKey: { name: 'spaceId', allowNull: false } });
Photo.belongsTo(User, { foreignKey: 'createdBy', as: 'creator', onDelete: 'SET NULL' });
Memory.hasMany(Photo, { foreignKey: 'memoryId', as: 'photos', onDelete: 'CASCADE' });
Photo.belongsTo(Memory, { foreignKey: 'memoryId' });
// Voice recordings and videos: the same way as photos, with the trash too
Space.hasMany(MemoryMedia, { foreignKey: { name: 'spaceId', allowNull: false }, onDelete: 'CASCADE' });
Memory.hasMany(MemoryMedia, { foreignKey: 'memoryId', as: 'media', onDelete: 'CASCADE' });
MemoryMedia.belongsTo(Memory, { foreignKey: 'memoryId', constraints: false });
MemoryMedia.belongsTo(User, { foreignKey: 'removedBy', as: 'remover', onDelete: 'SET NULL', constraints: false });
Photo.belongsTo(User, { foreignKey: 'removedBy', as: 'remover', onDelete: 'SET NULL', constraints: false });

CoupleInvite.belongsTo(User, { foreignKey: 'createdBy', as: 'creator', onDelete: 'CASCADE' });

// Social: one profile per space
Space.hasOne(Profile, { foreignKey: { name: 'spaceId', allowNull: false }, onDelete: 'CASCADE' });
Profile.belongsTo(Space, { foreignKey: { name: 'spaceId', allowNull: false } });
Profile.belongsTo(Photo, { foreignKey: 'avatarPhotoId', as: 'avatar', onDelete: 'SET NULL', constraints: false });

Follow.belongsTo(Profile, { foreignKey: 'followerProfileId', as: 'follower', onDelete: 'CASCADE' });
Follow.belongsTo(Profile, { foreignKey: 'followeeProfileId', as: 'followee', onDelete: 'CASCADE' });
Block.belongsTo(Profile, { foreignKey: 'blockerProfileId', as: 'blocker', onDelete: 'CASCADE' });
Block.belongsTo(Profile, { foreignKey: 'blockedProfileId', as: 'blocked', onDelete: 'CASCADE' });

Memory.hasMany(MemoryLike, { foreignKey: 'memoryId', onDelete: 'CASCADE' });
MemoryLike.belongsTo(Profile, { foreignKey: 'profileId', onDelete: 'CASCADE' });
MemoryLike.belongsTo(User, { foreignKey: 'userId', onDelete: 'SET NULL' });
Memory.hasMany(UserMemory, { foreignKey: 'memoryId', onDelete: 'CASCADE' });
UserMemory.belongsTo(Memory, { foreignKey: 'memoryId' });
UserMemory.belongsTo(User, { foreignKey: 'userId', onDelete: 'CASCADE' });
Memory.hasMany(MemoryComment, { foreignKey: 'memoryId', as: 'comments', onDelete: 'CASCADE' });
MemoryComment.belongsTo(Memory, { foreignKey: 'memoryId' });
MemoryComment.belongsTo(Profile, { foreignKey: 'profileId', as: 'author', onDelete: 'CASCADE' });
MemoryComment.belongsTo(User, { foreignKey: 'writtenBy', as: 'writer', onDelete: 'SET NULL' });
// Replies: one level under a top-level comment
MemoryComment.hasMany(MemoryComment, { foreignKey: 'parentId', as: 'replies', onDelete: 'CASCADE' });
MemoryComment.hasMany(CommentLike, { foreignKey: 'commentId', onDelete: 'CASCADE' });
CommentLike.belongsTo(Profile, { foreignKey: 'profileId', onDelete: 'CASCADE' });

Story.belongsTo(Profile, { foreignKey: 'profileId', as: 'profile', onDelete: 'CASCADE' });
Story.belongsTo(Profile, { foreignKey: 'refProfileId', as: 'refProfile', onDelete: 'CASCADE' });
Story.belongsTo(Memory, { foreignKey: 'refMemoryId', as: 'refMemory', onDelete: 'CASCADE' });
Story.hasOne(Photo, { foreignKey: 'storyId', as: 'photo', onDelete: 'CASCADE' });
Story.hasMany(StoryView, { foreignKey: 'storyId', as: 'views', onDelete: 'CASCADE' });
StoryView.belongsTo(Profile, { foreignKey: 'profileId', onDelete: 'CASCADE' });

Tag.belongsTo(Profile, { foreignKey: 'profileId', as: 'profile', onDelete: 'CASCADE' });
Tag.belongsTo(Profile, { foreignKey: 'taggedByProfileId', as: 'taggedBy', onDelete: 'CASCADE' });

Notification.belongsTo(Profile, { foreignKey: 'recipientProfileId', as: 'recipient', onDelete: 'CASCADE' });
Notification.belongsTo(Profile, { foreignKey: 'actorProfileId', as: 'actor', onDelete: 'CASCADE' });
Notification.belongsTo(Memory, { foreignKey: 'memoryId', onDelete: 'CASCADE' });
Notification.belongsTo(Story, { foreignKey: 'storyId', onDelete: 'CASCADE' });
Notification.belongsTo(Tag, { foreignKey: 'tagId', onDelete: 'CASCADE' });
Notification.belongsTo(MemoryComment, { foreignKey: 'commentId', onDelete: 'CASCADE' });

// Reports point at four kinds of content, so the target isn't tied to it in the database
Report.belongsTo(Profile, { foreignKey: 'reporterProfileId', as: 'reporter', onDelete: 'CASCADE' });

// What a memory said before its edits
Memory.hasMany(MemoryVersion, { foreignKey: 'memoryId', onDelete: 'CASCADE' });

// The phones and browsers that get a user's reminders
User.hasMany(PushSubscription, { foreignKey: 'userId', onDelete: 'CASCADE' });
PushSubscription.belongsTo(User, { foreignKey: 'userId' });

export {
  MemoryMedia,
  OpenSession,
  CoupleAnswer,
  sequelize,
  User,
  Space,
  SpaceMember,
  CoupleInvite,
  Event,
  Memory,
  Idea,
  Photo,
  Profile,
  Follow,
  Block,
  MemoryLike,
  UserMemory,
  MemoryComment,
  CommentLike,
  Story,
  StoryView,
  Tag,
  Notification,
  Report,
  Problem,
  EndedSession,
  PushSubscription,
  AppSetting,
  SentReminder,
  MemoryVersion,
};
