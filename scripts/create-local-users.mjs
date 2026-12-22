// Creates (or resets) the two test users of the local Supabase stack and writes
// .env.test.local for the e2e tests. Run by `npm run e2e`; safe to repeat.
// The secret key stays in this process and nothing sensitive is printed.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { isLocalUrl } from "./local-url.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

function fail(message) {
  console.error(message);
  process.exit(1);
}

function localStack() {
  try {
    const cli = fileURLToPath(new URL("../node_modules/supabase/dist/supabase.js", import.meta.url));
    const output = execFileSync(process.execPath, [cli, "status", "-o", "json"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return JSON.parse(output);
  } catch {
    return fail("The local Supabase stack is not running. Start it with: npx supabase start");
  }
}

const { API_URL: url, PUBLISHABLE_KEY: publishableKey, SECRET_KEY: secretKey } = localStack();
if (!isLocalUrl(url)) fail("Refusing to create test users: the Supabase URL is not local.");
if (!publishableKey || !secretKey) fail("The local Supabase stack did not report its keys.");

const { auth } = createClient(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data, error: listError } = await auth.admin.listUsers({ perPage: 1000 });
if (listError) fail(`Could not list the local users: ${listError.message}`);

const env = {
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
};

for (const [name, email] of [
  ["TEST_USER", "owner@example.com"],
  ["TEST_OTHER_USER", "other@example.com"],
]) {
  const password = randomBytes(24).toString("base64url");
  const existing = data.users.find((user) => user.email === email);
  const { error } = existing
    ? await auth.admin.updateUserById(existing.id, { password })
    : await auth.admin.createUser({ email, password, email_confirm: true });
  if (error) fail(`Could not prepare ${email}: ${error.message}`);
  env[`${name}_EMAIL`] = email;
  env[`${name}_PASSWORD`] = password;
}

const lines = Object.entries(env).map(([key, value]) => `${key}=${value}\n`);
writeFileSync(new URL("../.env.test.local", import.meta.url), lines.join(""));
console.log("Local test users ready; .env.test.local written.");
