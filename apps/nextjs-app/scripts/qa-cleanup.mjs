#!/usr/bin/env node
/**
 * Removes the accounts and rows created by scripts/qa-e2e.mjs and the manual
 * browser checks. Only touches accounts whose email starts with "qa." and ends
 * with "@example.com".
 *
 * Usage:
 *   npm run qa:cleanup
 *
 * Requires SUPABASE_SERVICE_ROLE_KEY in .env.local.
 */

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.",
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function isQaEmail(email) {
  return /^qa\..+@example\.com$/i.test(email ?? "");
}

async function main() {
  const { data, error } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (error) throw new Error(error.message);

  const qaUsers = data.users.filter((user) => isQaEmail(user.email));
  if (qaUsers.length === 0) {
    console.log("No QA accounts found. Nothing to clean up.");
    return;
  }

  const ids = qaUsers.map((user) => user.id);

  const { count: measurementCount, error: measurementError } = await admin
    .from("network_measurements")
    .delete({ count: "exact" })
    .in("submitted_by", ids);
  if (measurementError) throw new Error(measurementError.message);

  const { count: ticketCount, error: ticketError } = await admin
    .from("tickets")
    .delete({ count: "exact" })
    .in("created_by", ids);
  if (ticketError) throw new Error(ticketError.message);

  let removedUsers = 0;
  for (const user of qaUsers) {
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      console.error(`Could not delete ${user.email}: ${deleteError.message}`);
      continue;
    }
    removedUsers += 1;
  }

  console.log(`Deleted ${ticketCount ?? 0} tickets.`);
  console.log(`Deleted ${measurementCount ?? 0} network measurements.`);
  console.log(`Deleted ${removedUsers} of ${qaUsers.length} QA accounts.`);
}

main().catch((error) => {
  console.error("Cleanup failed:", error.message);
  process.exitCode = 1;
});
