import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { config } from '../config/index.js';
import { AppError } from '../utils/AppError.js';
import { signToken } from '../utils/jwt.js';
import { userService } from './user.service.js';

const BCRYPT_ROUNDS = 12;
const INVALID_CREDENTIALS = 'אימייל או סיסמה שגויים';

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
  issueToken(user) {
    return signToken(user.id);
  },

  getPublicConfig() {
    return { googleClientId: config.google.clientId || null };
  },

  async register({ email, password }) {
    if (await userService.findByEmail(email)) {
      throw AppError.conflict('האימייל הזה כבר רשום — נסו להתחבר');
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    return userService.create({ email, passwordHash });
  },

  async login({ email, password }) {
    const user = await userService.findByEmail(email);
    const valid = user?.passwordHash && (await bcrypt.compare(password, user.passwordHash));
    if (!valid) throw AppError.unauthorized(INVALID_CREDENTIALS);
    return user;
  },

  /**
   * Signs in with Google, linking to an existing account with the same verified email.
   * @returns {{ user: User, isNewUser: boolean }}
   */
  async loginWithGoogle(credential) {
    const { sub, email, email_verified: emailVerified, given_name: givenName, picture } =
      await verifyGoogleCredential(credential);

    const byGoogleId = await userService.findByGoogleId(sub);
    if (byGoogleId) return { user: byGoogleId, isNewUser: false };

    if (!email || !emailVerified) throw AppError.unauthorized('חשבון Google ללא אימייל מאומת');

    const byEmail = await userService.findByEmail(email);
    if (byEmail) {
      const user = await byEmail.update({ googleId: sub, avatarUrl: byEmail.avatarUrl || picture || null });
      return { user, isNewUser: false };
    }

    const user = await userService.create({ email, googleId: sub, name: givenName || null, avatarUrl: picture || null });
    return { user, isNewUser: true };
  },
};
