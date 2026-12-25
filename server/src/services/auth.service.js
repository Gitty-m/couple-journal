import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { config } from '../config/index.js';
import { AppError } from '../utils/AppError.js';
import { signToken, verifyToken } from '../utils/jwt.js';
import { sessionService } from './session.service.js';
import { aiDescriber } from './aiDescriber.service.js';
import { coupleService } from './couple.service.js';
import { userService } from './user.service.js';

/** A session in use gets a new token this long after its last one. */
const RENEW_AFTER_MS = 24 * 60 * 60 * 1000;
const BCRYPT_ROUNDS = 12;
const INVALID_CREDENTIALS = 'אימייל או סיסמה שגויים';

/** What a login is compared with when there's no password to compare with. No one's password. */
const nobodysHash = bcrypt.hash(randomUUID(), BCRYPT_ROUNDS);

const googleClient = config.google.clientId ? new OAuth2Client(config.google.clientId) : null;

async function verifyGoogleCredential(credential) {
  if (!googleClient) throw AppError.unavailable('התחברות עם Google אינה מוגדרת בשרת');
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: config.google.clientId });
    return ticket.getPayload();
  } catch {
    throw AppError.unauthorized('ההתחברות עם Google נכשלה, נסו שוב');
  }
}

export const authService = {
  /** A new session token for `user`, listed among the account's devices by the browser's `userAgent`. */
  async issueToken(user, userAgent) {
    const token = signToken(user);
    await sessionService.open(user.id, verifyToken(token), userAgent);
    return token;
  },

  /**
   * The user a session token belongs to, or null when it is invalid or the session was ended: alone (signed out of,
   * sessionService), or with all the account's sessions (`tokenVersion`).
   */
  async findSessionUser(token) {
    return (await this.findSession(token))?.user ?? null;
  },

  /** { user, sessionId, issuedAt } of a session token that still opens the app (findSessionUser), or null. */
  async findSession(token) {
    const session = verifyToken(token);
    if (!session || (await sessionService.isEnded(session.sessionId))) return null;
    const user = await userService.findById(session.userId);
    if (user?.tokenVersion !== session.version) return null;
    await sessionService.seen(session.sessionId);
    return { user, sessionId: session.sessionId, issuedAt: session.issuedAt };
  },

  /**
   * A token that a session in use goes on with, once a day, or null when it's not time yet (or it can't go on): so who
   * keeps coming is never signed out in the middle of the month.
   */
  async renew({ user, sessionId, issuedAt }) {
    if (!sessionId || Date.now() - issuedAt < RENEW_AFTER_MS) return null;
    const token = signToken(user, sessionId);
    return (await sessionService.goesOn(sessionId, verifyToken(token).expiresAt)) ? token : null;
  },

  /**
   * Signing out: ends this session on the server, not only its cookie. A token from before sessions had their own id
   * can't be ended alone, so it ends every session of its account.
   */
  async logout(token) {
    const session = verifyToken(token);
    if (!session) return;
    if (session.sessionId) return sessionService.end(session.sessionId);
    const user = await userService.findById(session.userId);
    if (user?.tokenVersion === session.version) await this.endAllSessions(user);
  },

  /** "Sign out everywhere": every open session of the account ends, on every device. */
  async endAllSessions(user) {
    await sessionService.forgetAll(user.id);
    return user.update({ tokenVersion: user.tokenVersion + 1 });
  },

  getPublicConfig() {
    return {
      googleClientId: config.google.clientId || null,
      aiAvailable: aiDescriber.isEnabled(),
      features: config.features,
    };
  },

  async register({ email, password }) {
    if (await userService.findByEmail(email)) {
      throw AppError.conflict('האימייל הזה כבר רשום — נסו להתחבר');
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    return userService.create({ email, passwordHash });
  },

  /** Takes as long whether or not the email has an account, so the time doesn't tell who has one. */
  async login({ email, password }) {
    const user = await userService.findByEmail(email);
    const matches = await bcrypt.compare(password, user?.passwordHash ?? (await nobodysHash));
    if (!user?.passwordHash || !matches) throw AppError.unauthorized(INVALID_CREDENTIALS);
    return user;
  },

  /** A new password from inside the app: the current one is checked first. Every session of the account ends. */
  async changePassword(user, { currentPassword, newPassword }) {
    await this.checkPassword(user, currentPassword);
    return this.setPassword(user, newPassword);
  },

  /** Before a change that needs it: the account's current password, when it has one (Google-only accounts don't). */
  async checkPassword(user, currentPassword) {
    if (user.passwordHash && !(await bcrypt.compare(currentPassword ?? '', user.passwordHash)))
      throw AppError.badRequest('הסיסמה הנוכחית לא נכונה');
  },

  /**
   * Gives the account a new password without asking for the old one, and ends its open sessions. Only for whoever runs
   * the server (scripts/set-password.js) and for changePassword: no route may reach it directly.
   */
  async setPassword(user, password) {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await sessionService.forgetAll(user.id);
    return user.update({ passwordHash, tokenVersion: user.tokenVersion + 1 });
  },

  /**
   * Signs in with Google, linking to an existing account with the same verified email.
   * Signing up with a password doesn't prove the email is yours, so someone else may have opened that account.
   * Google does prove it: linking takes away the password, every open session and any invite code, and
   * `linked` tells the client to explain. The content stays, since it may well be the same person's.
   * @returns {{ user: User, isNewUser: boolean, linked: boolean }}
   */
  async loginWithGoogle(credential) {
    const {
      sub,
      email,
      email_verified: emailVerified,
      given_name: givenName,
      picture,
    } = await verifyGoogleCredential(credential);

    const byGoogleId = await userService.findByGoogleId(sub);
    if (byGoogleId) return { user: byGoogleId, isNewUser: false, linked: false };

    if (!email || !emailVerified) throw AppError.unauthorized('חשבון Google ללא אימייל מאומת');

    const byEmail = await userService.findByEmail(email);
    if (byEmail) {
      const linked = Boolean(byEmail.passwordHash);
      const user = await byEmail.update({
        googleId: sub,
        avatarUrl: byEmail.avatarUrl || picture || null,
        ...(linked && { passwordHash: null, tokenVersion: byEmail.tokenVersion + 1 }),
      });
      if (linked) await Promise.all([coupleService.cancelInvites(user.id), sessionService.forgetAll(user.id)]);
      return { user, isNewUser: false, linked };
    }

    const user = await userService.create({
      email,
      googleId: sub,
      name: givenName || null,
      avatarUrl: picture || null,
    });
    return { user, isNewUser: true, linked: false };
  },
};
