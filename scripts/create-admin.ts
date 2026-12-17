import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { getDb } from "../src/db/client";
import { createUser, credentialsSchema, UserExistsError } from "../src/lib/users";

const MIN_PASSWORD_LENGTH = 12;

class MutedStdout extends Writable {
  muted = true;

  _write(chunk: Uint8Array | string, encoding: BufferEncoding, callback: () => void): void {
    if (!this.muted) {
      process.stdout.write(chunk, encoding);
    }
    callback();
  }
}

const mutedStdout = new MutedStdout();

async function ask(
  rl: ReturnType<typeof createInterface>,
  question: string,
  hidden: boolean,
): Promise<string> {
  process.stdout.write(question);
  mutedStdout.muted = hidden;
  const answer = await rl.question("");
  mutedStdout.muted = false;
  if (hidden) {
    process.stdout.write("\n");
  }
  return answer;
}

async function main(): Promise<void> {
  const rl = createInterface({
    input: process.stdin,
    output: mutedStdout,
    terminal: true,
  });

  try {
    const username = await ask(rl, "Username: ", false);
    const password = await ask(rl, "Password: ", true);
    const repeatPassword = await ask(rl, "Repeat password: ", true);

    const validationResult = credentialsSchema.safeParse({ username, password });

    if (!validationResult.success) {
      console.error("Invalid credentials");
      process.exitCode = 1;
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      console.error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
      process.exitCode = 1;
      return;
    }

    if (password !== repeatPassword) {
      console.error("Passwords do not match");
      process.exitCode = 1;
      return;
    }

    try {
      await createUser(getDb(), {
        username: validationResult.data.username,
        password,
        role: "admin",
      });
      console.warn(`Admin "${validationResult.data.username}" created.`);
    } catch (error) {
      if (error instanceof UserExistsError) {
        console.error("A user with this username already exists.");
        process.exitCode = 1;
      } else {
        throw error;
      }
    }
  } finally {
    rl.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
