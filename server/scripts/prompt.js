import readline from 'node:readline';
import { Writable } from 'node:stream';

/**
 * Questions and answers in a terminal window (or lines piped in, in the tests).
 * `ask` gives the typed line, or null once there are no more. `secret`: nothing shows while it's typed.
 */
export function createPrompt() {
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

  return {
    async ask(question, { secret = false } = {}) {
      input.setPrompt(question);
      if (typing) input.prompt();
      else process.stdout.write(question);
      hidden = secret;
      const { value, done } = await lines.next();
      hidden = false;
      if (secret) console.log();
      return done ? null : value;
    },
    close: () => input.close(),
  };
}
