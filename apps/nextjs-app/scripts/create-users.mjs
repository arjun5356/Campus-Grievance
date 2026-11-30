#!/usr/bin/env node
/**
 * Creates the first administrator and staff accounts.
 *
 * Usage (after filling .env.local):
 *   npm run seed:users -- --email admin@college.edu --password "..." --name "Registrar" --role admin
 *   npm run seed:users -- --email estate@college.edu --password "..." --name "Estate Officer" --role staff --department EST
 *
 * The script uses the service-role key, so it must only be run locally or in a
 * trusted environment. It never runs inside the web application.
 */

import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";

const HELP = `
Create a confirmed staff or administrator account.

Required:
  --email <address>       Sign-in email
  --password <password>   At least 8 characters
  --name "<full name>"    Display name
  --role <admin|staff>    Account role (default: admin)

Required for staff:
  --department <CODE>     Department code, e.g. EST, ITS, NET

Example:
  npm run seed:users -- --email admin@college.edu --password "ChangeMe123!" --name "Registrar" --role admin
`;

let values;
try {
  ({ values } = parseArgs({
    options: {
      email: { type: "string" },
      password: { type: "string" },
      name: { type: "string" },
      role: { type: "string" },
      department: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  }));
} catch (error) {
  console.error(error.message);
  console.error(HELP);
  process.exit(1);
}

if (values.help) {
  console.log(HELP);
  process.exit(0);
}

const email = values.email?.trim().toLowerCase();
const password = values.password;
const name = values.name?.trim();
const role = (values.role ?? "admin").trim().toLowerCase();
const departmentCode = values.department?.trim().toUpperCase();

if (!email || !password || !name) {
  console.error("Missing required arguments.\n" + HELP);
  process.exit(1);
}

if (password.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}

if (!["admin", "staff"].includes(role)) {
  console.error("Role must be admin or staff. Students self-register.");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.\n" +
      "Add them to .env.local, then run: npm run seed:users -- --help",
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findUserByEmail(target) {
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const match = data.users.find(
      (user) => user.email?.toLowerCase() === target,
    );
    if (match) return match;
    if (data.users.length < perPage) return null;
    page += 1;
  }
}

async function main() {
  let department = null;

  if (role === "staff") {
    if (!departmentCode) {
      console.error("Staff accounts require --department <CODE>.");
      process.exit(1);
    }

    const { data, error } = await admin
      .from("departments")
      .select("id, name, code")
      .eq("code", departmentCode)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      const { data: all } = await admin
        .from("departments")
        .select("code")
        .order("code");
      console.error(
        `Unknown department code "${departmentCode}". Available: ${
          all?.map((row) => row.code).join(", ") ?? "none (apply seed.sql first)"
        }`,
      );
      process.exit(1);
    }
    department = data;
  }

  let user = await findUserByEmail(email);
  let created = false;

  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name },
    });
    if (error) throw error;
    user = data.user;
    created = true;
  } else {
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      ban_duration: "none",
      email_confirm: true,
      user_metadata: { full_name: name },
    });
    if (error) throw error;
  }

  const { error: profileError } = await admin.from("profiles").upsert(
    {
      id: user.id,
      full_name: name,
      role,
      department_id: department?.id ?? null,
      is_active: true,
    },
    { onConflict: "id" },
  );

  if (profileError) throw profileError;

  console.log(
    [
      created ? "Created account." : "Account already existed; profile updated.",
      `  Email:      ${email}`,
      `  Role:       ${role}`,
      department ? `  Department: ${department.name} (${department.code})` : null,
      "  Status:     active",
      "",
      created ? "Share the password with the account holder securely." : "Password was left unchanged.",
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

main().catch((error) => {
  console.error("Failed:", error.message ?? error);
  process.exit(1);
});
