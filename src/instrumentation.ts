/**
 * Runs once when the server starts: checks environment variables.
 *
 * Fatal (refuses to start): a Supabase secret / service-role key placed in a
 * NEXT_PUBLIC_ variable. Those are bundled into the browser JavaScript, and a
 * service-role key bypasses every database permission.
 *
 * Warnings (production): non-HTTPS site or Supabase URL, missing config.
 */
function jwtRole(token: string) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return (JSON.parse(atob(payload)) as { role?: string }).role ?? null;
  } catch {
    return null;
  }
}

export function checkEnv(env: NodeJS.ProcessEnv = process.env) {
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith("NEXT_PUBLIC_") || !value) continue;
    if (/SERVICE_ROLE|SECRET|PRIVATE|PASSWORD/i.test(name)) {
      errors.push(`${name}: secrets must never use the NEXT_PUBLIC_ prefix (it is sent to every browser).`);
    }
    if (value.startsWith("sb_secret_") || jwtRole(value) === "service_role") {
      errors.push(`${name} holds a Supabase SECRET / service-role key. Use the anon or publishable key, and rotate the leaked key in Supabase → Project Settings → API.`);
    }
  }

  if (env.NODE_ENV === "production") {
    const site = env.NEXT_PUBLIC_SITE_URL;
    const supa = env.NEXT_PUBLIC_SUPABASE_URL;
    if (!site) warnings.push("NEXT_PUBLIC_SITE_URL is not set — using https://www.khabarhartaraf.in.");
    else if (/localhost|127\.0\.0\.1/.test(site)) warnings.push(`NEXT_PUBLIC_SITE_URL is ${site} — ignored, using https://www.khabarhartaraf.in. Fix it in the host's environment settings.`);
    else if (!site.startsWith("https://")) warnings.push(`NEXT_PUBLIC_SITE_URL should be https:// in production (is ${site}).`);
    if (!supa) warnings.push("NEXT_PUBLIC_SUPABASE_URL is not set.");
    else if (!supa.startsWith("https://")) warnings.push("NEXT_PUBLIC_SUPABASE_URL should be https:// in production.");
    if (!env.NEXT_PUBLIC_SUPABASE_ANON_KEY && !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      warnings.push("No Supabase anon/publishable key is set.");
    }
  }
  return { errors, warnings };
}

export function register() {
  const { errors, warnings } = checkEnv();
  for (const w of warnings) console.warn(`[env] ${w}`);
  if (errors.length) {
    for (const e of errors) console.error(`[env] ${e}`);
    throw new Error("Unsafe environment configuration — see [env] errors above.");
  }
}
