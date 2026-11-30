#!/usr/bin/env node
/**
 * Creates or resets the five accounts used by scripts/qa-e2e.mjs.
 *
 * Usage:
 *   npm run qa:seed
 *
 * Unlike scripts/create-users.mjs, this script may create student profiles
 * because it is test tooling. It never runs inside the web application and
 * requires the service-role key in .env.local.
 */

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.\n" +
      "Add them to .env.local and apply the migrations and seed first.",
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const QA_USERS = [
  {
    email: "qa.admin@example.com",
    password: "QaAdmin!2345",
    fullName: "QA Admin",
    role: "admin",
    department: null,
  },
  {
    email: "qa.staff@example.com",
    password: "QaStaff!2345",
    fullName: "QA Network Staff",
    role: "staff",
    department: "NET",
  },
  {
    email: "qa.staff.its@example.com",
    password: "QaStaff!2345",
    fullName: "QA IT Staff",
    role: "staff",
    department: "ITS",
  },
  {
    email: "qa.student1@example.com",
    password: "QaStudent!2345",
    fullName: "QA Student One",
    role: "student",
    department: null,
  },
  {
    email: "qa.student2@example.com",
    password: "QaStudent!2345",
    fullName: "QA Student Two",
    role: "student",
    department: null,
  },
];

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
  const { data: departments, error: departmentError } = await admin
    .from("departments")
    .select("id, code");
  if (departmentError) throw departmentError;

  const departmentByCode = new Map(
    (departments ?? []).map((row) => [row.code, row.id]),
  );

  let created = 0;
  let updated = 0;

  for (const account of QA_USERS) {
    const departmentId = account.department
      ? departmentByCode.get(account.department)
      : null;

    if (account.department && !departmentId) {
      throw new Error(
        `Department "${account.department}" is missing. Apply supabase/seed.sql first.`,
      );
    }

    let user = await findUserByEmail(account.email);

    if (!user) {
      const { data, error } = await admin.auth.admin.createUser({
        email: account.email,
        password: account.password,
        email_confirm: true,
        user_metadata: { full_name: account.fullName },
      });
      if (error) throw error;
      user = data.user;
      created += 1;
    } else {
      const { error } = await admin.auth.admin.updateUserById(user.id, {
        password: account.password,
        email_confirm: true,
        ban_duration: "none",
        user_metadata: { full_name: account.fullName },
      });
      if (error) throw error;
      updated += 1;
    }

    const { error: profileError } = await admin.from("profiles").upsert(
      {
        id: user.id,
        full_name: account.fullName,
        role: account.role,
        department_id: departmentId,
        is_active: true,
      },
      { onConflict: "id" },
    );
    if (profileError) throw profileError;

    const scope = account.department ? ` (${account.department})` : "";
    console.log(`  ${account.email} — ${account.role}${scope}`);
  }

  console.log(
    `\nQA accounts ready: ${created} created, ${updated} reset.`,
  );
}

main().catch((error) => {
  console.error("QA seed failed:", error.message ?? error);
  process.exitCode = 1;
});
