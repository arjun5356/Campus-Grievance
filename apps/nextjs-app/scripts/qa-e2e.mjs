/**
 * End-to-end behaviour test against the configured Supabase project.
 *
 * Uses dedicated QA accounts created by the bootstrap script. Run with:
 *   node --env-file=.env.local scripts/qa-e2e.mjs
 *
 * It creates tickets, comments and one network measurement, and leaves the QA
 * accounts in place so the same data can be inspected in the UI. Clean up with
 * scripts/qa-cleanup.mjs afterwards.
 */

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anon) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required.");
  process.exit(1);
}

let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function signIn(email, password) {
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Sign-in failed for ${email}: ${error.message}`);
  return { client, user: data.user };
}

async function main() {
  const admin = await signIn("qa.admin@example.com", "QaAdmin!2345");
  const netStaff = await signIn("qa.staff@example.com", "QaStaff!2345");
  const itsStaff = await signIn("qa.staff.its@example.com", "QaStaff!2345");
  const student1 = await signIn("qa.student1@example.com", "QaStudent!2345");
  const student2 = await signIn("qa.student2@example.com", "QaStudent!2345");

  console.log("\n=== reference data and routing ===");

  const { data: departments } = await student1.client
    .from("departments")
    .select("id, code, name");
  const { data: categories } = await student1.client
    .from("categories")
    .select("id, slug, default_department_id, is_active");
  const { data: locations } = await student1.client
    .from("locations")
    .select("id, building_code, name");

  check("student can read departments", (departments?.length ?? 0) === 7);
  check("student can read categories", (categories?.length ?? 0) === 8);
  check("student can read locations", (locations?.length ?? 0) === 10);

  const net = departments.find((row) => row.code === "NET");
  const its = departments.find((row) => row.code === "ITS");
  const ele = departments.find((row) => row.code === "ELE");
  const network = categories.find((row) => row.slug === "network");
  const electrical = categories.find((row) => row.slug === "electrical");
  const library = locations.find((row) => row.building_code === "LIB");
  const computerCentre = locations.find((row) => row.building_code === "CC");

  check("network category routes to NET", network?.default_department_id === net?.id);
  check("electrical category routes to ELE", electrical?.default_department_id === ele?.id);

  console.log("\n=== student creates a ticket; routing and SLA snapshot ===");

  const { data: t1, error: t1Error } = await student1.client
    .from("tickets")
    .insert({
      title: "QA-E2E No Wi-Fi in the library",
      description:
        "The library Wi-Fi drops every few minutes on the second floor reading room.",
      category_id: network.id,
      location_id: library.id,
      location_detail: "Second floor reading room",
      priority: "high",
      created_by: student1.user.id,
    })
    .select(
      "id, ticket_number, status, priority, department_id, assigned_to, sla_hours, sla_due_at, created_at",
    )
    .single();

  check("ticket created", !t1Error && !!t1, t1Error?.message);
  check("ticket starts open", t1?.status === "open");
  check("ticket number format", /^GRV-\d{2}-\d{4}$/.test(t1?.ticket_number ?? ""));
  check("ticket routed to NET", t1?.department_id === net?.id);
  check("high network SLA is 12h", t1?.sla_hours === 12);
  check(
    "SLA due is created + 12h",
    Math.abs(new Date(t1.sla_due_at).getTime() - (new Date(t1.created_at).getTime() + 12 * 3600000)) < 2000,
  );
  check("ticket starts unassigned", t1?.assigned_to === null);

  const { data: creationEvents } = await student1.client
    .from("ticket_events")
    .select("event_type, actor_id")
    .eq("ticket_id", t1.id);
  check(
    "creation event written",
    (creationEvents ?? []).some(
      (row) => row.event_type === "created" && row.actor_id === student1.user.id,
    ),
  );

  console.log("\n=== visibility isolation ===");

  const { data: student2View } = await student2.client
    .from("tickets")
    .select("id")
    .eq("id", t1.id);
  check("student 2 cannot see student 1's ticket", (student2View?.length ?? 0) === 0);

  const { data: itsView } = await itsStaff.client
    .from("tickets")
    .select("id")
    .eq("id", t1.id);
  check("ITS staff cannot see a NET ticket", (itsView?.length ?? 0) === 0);

  const { data: netView } = await netStaff.client
    .from("tickets")
    .select("id")
    .eq("id", t1.id);
  check("NET staff can see the NET ticket", (netView?.length ?? 0) === 1);

  console.log("\n=== immutable content and student restrictions ===");

  const { error: titleEdit } = await student1.client
    .from("tickets")
    .update({ title: "Hacked" })
    .eq("id", t1.id);
  check("student cannot edit the title", titleEdit?.code === "42501", titleEdit?.message);

  const { error: slaEdit } = await student1.client
    .from("tickets")
    .update({ sla_due_at: new Date().toISOString() })
    .eq("id", t1.id);
  check("student cannot edit the SLA deadline", !!slaEdit, slaEdit?.message);

  const { data: prematureClose } = await student1.client
    .from("tickets")
    .update({ status: "closed" })
    .eq("id", t1.id)
    .select("id");
  check("student cannot close an open ticket", (prematureClose?.length ?? 0) === 0);

  console.log("\n=== staff workflow ===");

  const { data: claimed, error: claimError } = await netStaff.client
    .from("tickets")
    .update({ assigned_to: netStaff.user.id })
    .eq("id", t1.id)
    .select("status, assigned_to, assigned_at")
    .single();
  check(
    "staff claim moves open -> assigned",
    !claimError && claimed?.status === "assigned" && claimed?.assigned_to === netStaff.user.id,
    claimError?.message,
  );
  check("assignment timestamp stamped", !!claimed?.assigned_at);

  const { error: colleagueAssign } = await netStaff.client
    .from("tickets")
    .update({ assigned_to: itsStaff.user.id })
    .eq("id", t1.id);
  check("staff cannot assign a colleague", colleagueAssign?.code === "42501", colleagueAssign?.message);

  const { error: departmentMove } = await netStaff.client
    .from("tickets")
    .update({ department_id: its.id })
    .eq("id", t1.id);
  check("staff cannot move a ticket to another department", departmentMove?.code === "42501", departmentMove?.message);

  const { data: started } = await netStaff.client
    .from("tickets")
    .update({ status: "in_progress" })
    .eq("id", t1.id)
    .select("status")
    .single();
  check("staff starts work", started?.status === "in_progress");

  const { error: noNote } = await netStaff.client
    .from("tickets")
    .update({ status: "resolved" })
    .eq("id", t1.id);
  check("resolution without a note is rejected", noNote?.code === "22023", noNote?.message);

  const { data: resolved } = await netStaff.client
    .from("tickets")
    .update({
      status: "resolved",
      resolution_note: "Replaced the access point and verified coverage on the second floor.",
    })
    .eq("id", t1.id)
    .select("status, resolved_at, resolution_note")
    .single();
  check("staff resolves with a note", resolved?.status === "resolved" && !!resolved?.resolved_at);

  console.log("\n=== comments and internal notes ===");

  const { error: internalError } = await netStaff.client.from("ticket_comments").insert({
    ticket_id: t1.id,
    author_id: netStaff.user.id,
    body: "Internal: replacement access point installed, monitoring for a week.",
    is_internal: true,
  });
  check("staff can write an internal note", !internalError, internalError?.message);

  const { data: studentComments } = await student1.client
    .from("ticket_comments")
    .select("id, is_internal")
    .eq("ticket_id", t1.id);
  check("student cannot see internal notes", (studentComments?.length ?? 0) === 0);

  const { error: studentInternal } = await student1.client.from("ticket_comments").insert({
    ticket_id: t1.id,
    author_id: student1.user.id,
    body: "Trying to write an internal note as a student.",
    is_internal: true,
  });
  check("student cannot write an internal note", studentInternal?.code === "42501", studentInternal?.message);

  const { error: publicComment } = await student1.client.from("ticket_comments").insert({
    ticket_id: t1.id,
    author_id: student1.user.id,
    body: "Thank you, the connection has been stable all afternoon.",
    is_internal: false,
  });
  check("student can write a public comment", !publicComment, publicComment?.message);

  const { error: foreignComment } = await student2.client.from("ticket_comments").insert({
    ticket_id: t1.id,
    author_id: student2.user.id,
    body: "Commenting on a ticket I cannot see.",
    is_internal: false,
  });
  check("student 2 cannot comment on student 1's ticket", foreignComment?.code === "42501", foreignComment?.message);

  const { data: staffComments } = await netStaff.client
    .from("ticket_comments")
    .select("id, is_internal")
    .eq("ticket_id", t1.id);
  check("staff sees public and internal comments", (staffComments?.length ?? 0) === 2);

  const { error: commentEdit } = await netStaff.client
    .from("ticket_comments")
    .update({ body: "Edited" })
    .eq("ticket_id", t1.id);
  check("comments are immutable", !!commentEdit, commentEdit?.message);

  console.log("\n=== reporter reopen, re-resolve, then confirm ===");

  const { data: reopened, error: reopenError } = await student1.client
    .from("tickets")
    .update({ status: "in_progress" })
    .eq("id", t1.id)
    .select("status, reopen_count, resolved_at")
    .single();
  check(
    "reporter reopens a resolved ticket",
    !reopenError &&
      reopened?.status === "in_progress" &&
      reopened?.reopen_count === 1 &&
      reopened?.resolved_at === null,
    reopenError?.message,
  );

  const { data: reopenedEvents } = await student1.client
    .from("ticket_events")
    .select("event_type")
    .eq("ticket_id", t1.id);
  check("reopen event written", (reopenedEvents ?? []).some((row) => row.event_type === "reopened"));

  const { data: reresolved, error: reresolveError } = await netStaff.client
    .from("tickets")
    .update({
      status: "resolved",
      resolution_note: "Second visit: replaced the cable run feeding the access point.",
    })
    .eq("id", t1.id)
    .select("status")
    .single();
  check("staff resolves the reopened ticket", !reresolveError && reresolved?.status === "resolved", reresolveError?.message);

  const { data: closed, error: closeError } = await student1.client
    .from("tickets")
    .update({ status: "closed" })
    .eq("id", t1.id)
    .select("status, closed_at")
    .single();
  check(
    "reporter confirms and closes the resolved ticket",
    !closeError && closed?.status === "closed" && !!closed?.closed_at,
    closeError?.message,
  );

  console.log("\n=== admin routing, priority and status ===");

  const { data: t2 } = await student2.client
    .from("tickets")
    .insert({
      title: "QA-E2E Slow network in the computer centre",
      description: "Downloads take several minutes on the wired network in the computer centre.",
      category_id: electrical.id,
      location_id: computerCentre.id,
      priority: "medium",
      created_by: student2.user.id,
    })
    .select("id, status, department_id, sla_hours, created_at, sla_due_at")
    .single();

  check("second ticket routed to ELE", t2?.department_id === ele?.id);

  const { data: elePolicy } = await student2.client
    .from("sla_policies")
    .select("resolution_hours")
    .eq("category_id", electrical.id)
    .eq("priority", "medium")
    .single();
  check("second ticket SLA matches policy", t2?.sla_hours === elePolicy?.resolution_hours);

  const { data: moved } = await admin.client
    .from("tickets")
    .update({ department_id: its.id, assigned_to: null })
    .eq("id", t2.id)
    .select("department_id, assigned_to")
    .single();
  check("admin moves a ticket between departments", moved?.department_id === its?.id && moved?.assigned_to === null);

  const { data: assigned } = await admin.client
    .from("tickets")
    .update({ assigned_to: itsStaff.user.id })
    .eq("id", t2.id)
    .select("status, assigned_to")
    .single();
  check("admin assigns a department staff member", assigned?.status === "assigned" && assigned?.assigned_to === itsStaff.user.id);

  const { data: urgent } = await admin.client
    .from("tickets")
    .update({ priority: "urgent" })
    .eq("id", t2.id)
    .select("priority, sla_hours, sla_due_at, created_at")
    .single();
  check("urgent priority recalculates to 4h", urgent?.sla_hours === 4);
  check(
    "recalculated deadline uses the original creation time",
    Math.abs(new Date(urgent.sla_due_at).getTime() - (new Date(urgent.created_at).getTime() + 4 * 3600000)) < 2000,
  );

  const { data: adminEvents } = await admin.client
    .from("ticket_events")
    .select("event_type")
    .eq("ticket_id", t2.id);
  check(
    "priority and SLA events written",
    (adminEvents ?? []).some((row) => row.event_type === "priority_changed") &&
      (adminEvents ?? []).some((row) => row.event_type === "sla_recalculated"),
  );

  const { data: adminClosed } = await admin.client
    .from("tickets")
    .update({ status: "closed" })
    .eq("id", t2.id)
    .select("status, closed_at")
    .single();
  check("admin can correct the status to closed", adminClosed?.status === "closed");

  console.log("\n=== admin account guardrails and deactivation ===");

  const { error: selfDemote } = await admin.client.rpc("admin_update_user", {
    p_profile_id: admin.user.id,
    p_role: "student",
    p_department_id: null,
    p_is_active: true,
  });
  check("admin cannot demote themselves", selfDemote?.code === "22023", selfDemote?.message);

  const { error: selfDeactivate } = await admin.client.rpc("admin_update_user", {
    p_profile_id: admin.user.id,
    p_role: "admin",
    p_department_id: null,
    p_is_active: false,
  });
  check("admin cannot deactivate themselves", selfDeactivate?.code === "22023", selfDeactivate?.message);

  const { error: deactivateError } = await admin.client.rpc("admin_update_user", {
    p_profile_id: student2.user.id,
    p_role: "student",
    p_department_id: null,
    p_is_active: false,
  });
  check("admin can deactivate an account", !deactivateError, deactivateError?.message);

  const { data: inactiveTickets } = await student2.client.from("tickets").select("id");
  const { data: inactiveProfiles } = await student2.client.from("profiles").select("id");
  check("deactivated account sees no tickets", (inactiveTickets?.length ?? 0) === 0);
  check("deactivated account sees no profiles", (inactiveProfiles?.length ?? 0) === 0);

  const { error: reactivateError } = await admin.client.rpc("admin_update_user", {
    p_profile_id: student2.user.id,
    p_role: "student",
    p_department_id: null,
    p_is_active: true,
  });
  check("admin can reactivate the account", !reactivateError, reactivateError?.message);

  console.log("\n=== moving staff releases their active tickets ===");

  const { data: t3 } = await student1.client
    .from("tickets")
    .insert({
      title: "QA-E2E Network cabinet inspection",
      description: "The network cabinet on the second floor is making a loud fan noise.",
      category_id: network.id,
      location_id: library.id,
      priority: "low",
      created_by: student1.user.id,
    })
    .select("id")
    .single();

  const { data: t3Claimed } = await netStaff.client
    .from("tickets")
    .update({ assigned_to: netStaff.user.id })
    .eq("id", t3.id)
    .select("status, assigned_to")
    .single();
  check("third ticket claimed before the staff move", t3Claimed?.status === "assigned");

  const { error: moveStaffError } = await admin.client.rpc("admin_update_user", {
    p_profile_id: netStaff.user.id,
    p_role: "staff",
    p_department_id: its.id,
    p_is_active: true,
  });
  check("admin can move staff to another department", !moveStaffError, moveStaffError?.message);

  const { data: released } = await admin.client
    .from("tickets")
    .select("status, assigned_to")
    .eq("id", t3.id)
    .single();
  check("moving staff releases their active ticket", released?.assigned_to === null && released?.status === "open");

  const { error: moveBackError } = await admin.client.rpc("admin_update_user", {
    p_profile_id: netStaff.user.id,
    p_role: "staff",
    p_department_id: net.id,
    p_is_active: true,
  });
  check("admin can move the staff member back", !moveBackError, moveBackError?.message);

  console.log("\n=== network measurements and aggregates ===");

  const { data: measurement, error: measurementError } = await student1.client
    .from("network_measurements")
    .insert({
      submitted_by: student1.user.id,
      location_id: library.id,
      location_detail: "QA second floor reading room",
      connection_type: "wifi",
      issue_type: "slow",
      download_mbps: 100,
      upload_mbps: 50,
      latency_ms: 20,
      packet_loss_pct: 0,
      description: "QA-E2E measurement: library Wi-Fi during the afternoon peak.",
    })
    .select("id, quality_score")
    .single();
  check("student submits a measurement", !measurementError && !!measurement, measurementError?.message);
  check("documented quality score is 100", Number(measurement?.quality_score) === 100);

  const { data: student2Measurements } = await student2.client
    .from("network_measurements")
    .select("id");
  check(
    "student 2 cannot see student 1's raw measurement",
    !(student2Measurements ?? []).some((row) => row.id === measurement.id),
  );

  const { data: staffMeasurements } = await netStaff.client
    .from("network_measurements")
    .select("id");
  check(
    "staff can see campus measurements",
    (staffMeasurements ?? []).some((row) => row.id === measurement.id),
  );

  const { error: spoofError } = await student1.client.from("network_measurements").insert({
    submitted_by: student2.user.id,
    location_id: library.id,
    connection_type: "wifi",
    issue_type: "slow",
    download_mbps: 10,
    upload_mbps: 5,
    latency_ms: 100,
    packet_loss_pct: 5,
    description: "Trying to submit on behalf of another user.",
  });
  check("a user cannot submit on behalf of someone else", spoofError?.code === "42501", spoofError?.message);

  const { data: locationStats, error: statsError } = await student1.client.rpc(
    "network_location_stats",
    { p_days: 30 },
  );
  const libraryStats = (locationStats ?? []).find((row) => row.location_name === "Library");
  check("location aggregate includes the measurement", !statsError && libraryStats?.submissions >= 1, statsError?.message);

  const { data: overview, error: overviewError } = await student1.client.rpc(
    "network_overview",
    { p_days: 30 },
  );
  check(
    "campus overview returns the submitted average",
    !overviewError && Number(overview?.[0]?.avg_download) >= 100,
    overviewError?.message,
  );

  console.log("\n=== profile self-service and audit trail ===");

  const { error: profileEdit } = await student1.client
    .from("profiles")
    .update({ full_name: "QA Student 1 Updated", roll_number: "QA-ROLL-1" })
    .eq("id", student1.user.id);
  check("user can edit their own name and roll number", !profileEdit, profileEdit?.message);

  const { error: roleEscalation } = await student1.client
    .from("profiles")
    .update({ role: "admin" })
    .eq("id", student1.user.id);
  check("user cannot escalate their own role", roleEscalation?.code === "42501", roleEscalation?.message);

  const { data: otherProfile } = await student1.client
    .from("profiles")
    .update({ full_name: "Not Allowed" })
    .eq("id", student2.user.id)
    .select("id");
  check("user cannot edit another profile", (otherProfile?.length ?? 0) === 0);

  const { error: eventInsert } = await student1.client.from("ticket_events").insert({
    ticket_id: t1.id,
    actor_id: student1.user.id,
    event_type: "created",
  });
  check("clients cannot write audit events", eventInsert?.code === "42501", eventInsert?.message);

  console.log(`\n=== result: ${passed} passed, ${failed} failed ===`);
  console.log(`T1=${t1.id} T2=${t2.id} T3=${t3.id} measurement=${measurement?.id}`);

  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error("\nTest run aborted:", error.message);
  process.exitCode = 1;
});
