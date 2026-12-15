#!/usr/bin/env node
/**
 * Copy users (profiles) and their module roles from production to the DEV database, so people
 * can sign in to dev.etur.rabaz.co.il with their real permissions. Nothing else is copied.
 *
 *   SOURCE_DATABASE_URL=<production, read-only use> DATABASE_URL=<dev neon> node scripts/sync-users-to-dev.mjs
 *
 * Production is only read. The target must be a Neon host. Prints counts only — no names or emails.
 */
import postgres from "postgres";

const clean = (url) => url.trim().replace(/^["']|["']$/g, "").replace(/[?&]channel_binding=[^&]*/, "");
const sourceUrl = process.env.SOURCE_DATABASE_URL && clean(process.env.SOURCE_DATABASE_URL);
const targetUrl = process.env.DATABASE_URL && clean(process.env.DATABASE_URL);
if (!sourceUrl || !targetUrl) {
  console.error("Set SOURCE_DATABASE_URL (production) and DATABASE_URL (dev Neon).");
  process.exit(1);
}
if (!new URL(targetUrl).hostname.endsWith("neon.tech")) {
  console.error("Refusing: the target must be the dev (Neon) database.");
  process.exit(1);
}
if (new URL(sourceUrl).hostname.endsWith("neon.tech")) {
  console.error("Refusing: the source should be production, not Neon.");
  process.exit(1);
}

const source = postgres(sourceUrl, { max: 1, prepare: false });
const target = postgres(targetUrl, { max: 1, prepare: false });

async function columns(db, table) {
  const rows = await db`select column_name from information_schema.columns
    where table_schema = 'public' and table_name = ${table} order by ordinal_position`;
  return rows.map((r) => r.column_name);
}

try {
  await source`set session characteristics as transaction read only`;
  const [srcProfileCols, dstProfileCols, srcRoleCols, dstRoleCols] = await Promise.all([
    columns(source, "profiles"),
    columns(target, "profiles"),
    columns(source, "user_module_roles"),
    columns(target, "user_module_roles"),
  ]);
  const profileCols = srcProfileCols.filter((c) => dstProfileCols.includes(c));
  const roleCols = srcRoleCols.filter((c) => dstRoleCols.includes(c));

  const profiles = await source`select ${source(profileCols)} from profiles`;
  const roles = await source`select ${source(roleCols)} from user_module_roles`;

  const result = await target.begin(async (tx) => {
    let upserted = 0;
    let matchedByEmail = 0;
    const synced = [];
    // production user id → dev user id (differs when dev created the same person separately)
    const idMap = new Map();
    const updates = profileCols.filter((c) => c !== "id");
    for (const profile of profiles) {
      if (profile.email) {
        const clash = await tx`select id from profiles where lower(email) = lower(${profile.email}) and id <> ${profile.id}`;
        if (clash.length) {
          // Same person, different id in dev: update that row in place (keeps dev's own links to it).
          const devId = clash[0].id;
          await tx`update profiles set ${tx(Object.fromEntries(updates.map((c) => [c, profile[c]])), updates)}
            where id = ${devId}`;
          matchedByEmail += 1;
          idMap.set(profile.id, devId);
          synced.push(devId);
          continue;
        }
      }
      idMap.set(profile.id, profile.id);
      await tx`
        insert into profiles ${tx(profile, profileCols)}
        on conflict (id) do update set ${tx(
          Object.fromEntries(updates.map((c) => [c, profile[c]])),
          updates,
        )}`;
      upserted += 1;
      synced.push(profile.id);
    }
    // Roles: for every synced user, dev mirrors production exactly.
    await tx`delete from user_module_roles where user_id = any(${synced}::uuid[])`;
    let roleRows = 0;
    for (const role of roles) {
      const devUserId = idMap.get(role.user_id);
      if (!devUserId) continue;
      await tx`insert into user_module_roles ${tx({ ...role, user_id: devUserId }, roleCols)}`;
      roleRows += 1;
    }
    return { upserted, matchedByEmail, roleRows };
  });

  console.log(
    `Users copied/updated: ${result.upserted} of ${profiles.length}` +
      (result.matchedByEmail ? ` (+${result.matchedByEmail} matched by email to an existing dev user)` : "") +
      `; module roles: ${result.roleRows}.`,
  );
} finally {
  await Promise.all([source.end(), target.end()]);
}
