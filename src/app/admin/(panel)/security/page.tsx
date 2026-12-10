import { requireAdmin } from "@/lib/auth";
import { adminDate } from "@/lib/utils";

export const metadata = { title: "Security log" };

type Event = {
  id: number;
  kind: string;
  actor: string | null;
  email: string | null;
  ip: string | null;
  detail: Record<string, unknown> | null;
  created_at: string;
};

const LABEL: Record<string, string> = {
  login_failed: "Failed sign-in",
  login_locked: "Sign-in blocked (locked)",
  login_ok: "Signed in",
  mfa_failed: "Wrong two-step code",
  mfa_enrolled: "Two-step login turned on",
  mfa_removed: "Two-step login removed",
  staff_added: "Staff added",
  staff_removed: "Staff removed",
  role_changed: "Role changed",
  site_code_changed: "Site code / tracking changed",
  ad_code_changed: "Ad code changed",
};
const ALERT = new Set(["login_failed", "login_locked", "mfa_failed", "mfa_removed", "staff_added", "role_changed", "site_code_changed", "ad_code_changed"]);

function describe(e: Event) {
  const d = e.detail ?? {};
  if (e.kind === "role_changed") return `${d.from} → ${d.to}`;
  if (e.kind === "staff_added" || e.kind === "staff_removed") return String(d.role ?? "");
  if (e.kind === "ad_code_changed") return `slot ${d.slot}${d.active ? " (active)" : ""}`;
  if (e.kind === "site_code_changed") {
    return [d.head_code_changed && "custom head code", d.ga_measurement_id && `GA ${d.ga_measurement_id}`, d.robots_block_all && "search engines blocked"]
      .filter(Boolean)
      .join(" · ");
  }
  return "";
}

/** Request-time cutoff (this page is dynamic: requireAdmin() opts out of prerendering). */
function hoursAgo(h: number) {
  return new Date(Date.now() - h * 3600_000).toISOString();
}

export default async function SecurityPage(props: PageProps<"/admin/security">) {
  const { supabase } = await requireAdmin();
  const sp = await props.searchParams;
  const only = (Array.isArray(sp.kind) ? sp.kind[0] : sp.kind) ?? "";

  const since = hoursAgo(24);
  let list = supabase.from("news_security_events").select("*").order("created_at", { ascending: false }).limit(200);
  if (only) list = list.eq("kind", only);
  const [{ data, error }, { data: recentFails }, { data: staff }] = await Promise.all([
    list,
    supabase.from("news_security_events").select("email,ip").in("kind", ["login_failed", "login_locked", "mfa_failed"]).gte("created_at", since).limit(2000),
    supabase.from("news_profiles").select("id,email,full_name"),
  ]);
  const events = (data as Event[] | null) ?? [];
  const names = new Map(((staff as { id: string; email: string | null; full_name: string | null }[] | null) ?? []).map((s) => [s.id, s.full_name ?? s.email ?? s.id]));

  // Who is being targeted in the last 24h
  const byEmail = new Map<string, { count: number; ips: Set<string> }>();
  for (const r of (recentFails as { email: string | null; ip: string | null }[] | null) ?? []) {
    const k = r.email ?? "(none)";
    const v = byEmail.get(k) ?? { count: 0, ips: new Set<string>() };
    v.count++;
    if (r.ip) v.ips.add(r.ip);
    byEmail.set(k, v);
  }
  const targeted = [...byEmail].sort((a, b) => b[1].count - a[1].count).slice(0, 10);

  return (
    <div className="max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Security log</h1>
        <p className="mt-1 text-sm text-muted">
          Sign-ins, lockouts, team and role changes, and changes to code that runs on every page. After 5 wrong passwords or
          two-step codes an account is locked for 15 minutes; after 20 from one address, that address is blocked.
        </p>
      </div>

      {error && (
        <p className="rounded-md bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          The security log isn’t set up yet. Run <code>supabase/migrations/20261202000000_security.sql</code> in the Supabase SQL Editor.
        </p>
      )}

      <section className="rounded-lg border border-line bg-surface p-4">
        <h2 className="font-bold">Failed sign-ins, last 24 hours</h2>
        {targeted.length === 0 ? (
          <p className="mt-1 text-sm text-muted">None.</p>
        ) : (
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr><th className="py-1">Email tried</th><th>Attempts</th><th>From addresses</th></tr>
            </thead>
            <tbody>
              {targeted.map(([email, v]) => (
                <tr key={email} className={`border-t border-line ${v.count >= 5 ? "text-red-600" : ""}`}>
                  <td className="py-1.5 font-semibold">{email}</td>
                  <td>{v.count}</td>
                  <td className="text-xs">{v.ips.size} {v.ips.size === 1 ? "address" : "addresses"} · {[...v.ips].slice(0, 3).join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Filter by event">
        {[["", "All"], ...Object.entries(LABEL)].map(([k, v]) => (
          <a key={k} href={k ? `/admin/security?kind=${k}` : "/admin/security"} className={`rounded-full border px-3 py-1 font-semibold ${only === k ? "border-brand bg-brand text-white" : "border-line bg-surface"}`}>
            {v}
          </a>
        ))}
      </nav>

      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted">
            <tr><th className="px-3 py-2">When</th><th>Event</th><th>Account</th><th>By</th><th>Details</th><th className="pr-3">IP</th></tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className="border-t border-line align-top">
                <td className="whitespace-nowrap px-3 py-2 text-xs">{adminDate(e.created_at)}</td>
                <td className={`py-2 font-semibold ${ALERT.has(e.kind) ? "text-amber-700 dark:text-amber-400" : ""}`}>{LABEL[e.kind] ?? e.kind}</td>
                <td className="py-2">{e.email ?? "—"}</td>
                <td className="py-2 text-xs">{e.actor ? names.get(e.actor) ?? "unknown user" : "—"}</td>
                <td className="py-2 text-xs">{describe(e)}</td>
                <td className="py-2 pr-3 font-mono text-xs">{e.ip ?? ""}</td>
              </tr>
            ))}
            {events.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-muted">No events yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
