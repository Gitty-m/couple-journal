// CLI: a double click on reset-password.cmd. Gives an account a new password, on the computer the journal runs from.
// For when the password is forgotten, until the app can send a reset email. Works while the journal is running.
import readline from 'node:readline';
import { Writable } from 'node:stream';
import { sequelize } from '../src/config/database.js';
import { User } from '../src/models/index.js';
import { authService } from '../src/services/auth.service.js';
import { userService } from '../src/services/user.service.js';
import { MIN_PASSWORD_LENGTH, registerSchema } from '../src/validators/auth.validator.js';

let hidden = false;
const screen = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const typing = Boolean(process.stdin.isTTY);
const input = readline.createInterface({ input: process.stdin, output: screen, terminal: typing });
const lines = input[Symbol.asyncIterator]();

async function ask(question, { secret = false } = {}) {
  input.setPrompt(question);
  if (typing) input.prompt();
  else process.stdout.write(question);
  hidden = secret;
  const { value, done } = await lines.next();
  hidden = false;
  if (secret) console.log();
  if (done) throw new Error('Stopped. Nothing was changed.');
  return value;
}

/** Enough to recognize an address of your own, not enough to learn someone else's. */
const masked = (email) => email.replace(/^(.{1,2})[^@]*/, '$1***');

async function askForAccount() {
  for (;;) {
    const user = await userService.findByEmail(await ask('Email: '));
    if (user) return user;
    const emails = (await User.findAll({ attributes: ['email'] })).map((u) => masked(u.email));
    console.log(`No account has this email. The accounts here: ${emails.join(', ') || 'none'}\n`);
  }
}

async function askForPassword() {
  for (;;) {
    const password = await ask('New password (nothing shows while you type): ', { secret: true });
    const { length } = password;
    if (!registerSchema.shape.password.safeParse(password).success) {
      console.log(`It has ${length} characters, and must have between ${MIN_PASSWORD_LENGTH} and 128.\n`);
    } else if (!/^[\x20-\x7e]+$/.test(password)) {
      console.log('It has letters that are not English. Switch the keyboard to English and try again.\n');
    } else if ((await ask('The same password again: ', { secret: true })) !== password) {
      console.log('The two are not the same. Try again.\n');
    } else {
      return password;
    }
  }
}

try {
  const user = await askForAccount();
  await authService.setPassword(user, await askForPassword());
  console.log('\nDone. Sign in to the journal with this email and the new password.');
} catch (error) {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
} finally {
  input.close();
  await sequelize.close();
}
