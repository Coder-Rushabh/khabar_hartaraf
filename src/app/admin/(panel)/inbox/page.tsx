import Link from "next/link";
import { requireEditor } from "@/lib/auth";
import { ConfirmForm, SubmitButton } from "@/components/admin/forms";
import { deleteMessage, deleteMessagesFrom, markMessage } from "../../actions";
import type { ContactMessage } from "@/lib/types";
import { adminDate } from "@/lib/utils";

export const metadata = { title: "Inbox" };

const TOPICS: Record<string, string> = {
  general: "General", "news-tip": "News tip", correction: "Correction", grievance: "Grievance", advertising: "Advertising", careers: "Careers",
  privacy: "Data request",
};

export default async function InboxPage(props: PageProps<"/admin/inbox">) {
  const { supabase, profile } = await requireEditor();
  const sp = await props.searchParams;
  const topic = (Array.isArray(sp.topic) ? sp.topic[0] : sp.topic) ?? "";
  // ?email=… lists everything one person sent (for data access / deletion requests).
  const sender = ((Array.isArray(sp.email) ? sp.email[0] : sp.email) ?? "").trim().toLowerCase();
  let req = supabase.from("news_contact_messages").select("*").order("created_at", { ascending: false }).limit(sender ? 1000 : 100);
  if (topic) req = req.eq("topic", topic);
  if (sender) req = req.ilike("email", sender.replace(/[\\%_]/g, "\\$&")); // exact match, any case
  const { data } = await req;
  const messages = (data as ContactMessage[] | null) ?? [];

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Inbox</h1>
        <p className="mt-1 text-sm text-muted">
          Messages from the contact form on /contact. Grievances must be acknowledged and resolved on time. Messages are deleted
          automatically after 12 months. For a <b>data request</b>, open the sender&apos;s messages (click their address&apos;s
          &ldquo;All from sender&rdquo;), reply with a copy or correct it, and an admin can delete everything they sent.
        </p>
      </div>
      {sender && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-brand bg-surface p-3 text-sm">
          <span>
            Showing all {messages.length} message{messages.length === 1 ? "" : "s"} from <b>{sender}</b>
          </span>
          <Link href="/admin/inbox" className="text-brand underline">Show everyone</Link>
          {profile.role === "admin" && messages.length > 0 && (
            <ConfirmForm action={deleteMessagesFrom} id={sender} label="Delete all from this sender" />
          )}
        </div>
      )}
      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Filter by topic">
        {[["", "All"], ...Object.entries(TOPICS)].map(([k, v]) => (
          <a key={k} href={k ? `/admin/inbox?topic=${k}` : "/admin/inbox"} className={`rounded-full border px-3 py-1 font-semibold ${topic === k ? "border-brand bg-brand text-white" : "border-line bg-surface"}`}>
            {v}
          </a>
        ))}
      </nav>
      <ul className="space-y-3">
        {messages.map((m) => (
          <li key={m.id} className={`rounded-lg border bg-surface p-4 ${m.is_read ? "border-line" : "border-brand"}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {!m.is_read && <span className="mr-2 rounded bg-brand px-1.5 text-xs text-white">NEW</span>}
                  {m.name} · <a href={`mailto:${m.email}`} className="text-brand hover:underline">{m.email}</a>
                  {m.phone && <span className="text-muted"> · {m.phone}</span>}
                </p>
                <p className="text-xs text-muted">
                  {TOPICS[m.topic] ?? m.topic} · {adminDate(m.created_at)}
                  {m.consent_at && " · accepted privacy policy & terms"}
                  {!sender && (
                    <>
                      {" · "}
                      <Link href={`/admin/inbox?email=${encodeURIComponent(m.email.toLowerCase())}`} className="text-brand hover:underline">All from sender</Link>
                    </>
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                <form action={markMessage}>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="read" value={m.is_read ? "0" : "1"} />
                  <SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">{m.is_read ? "Mark unread" : "Mark read"}</SubmitButton>
                </form>
                {profile.role === "admin" && <ConfirmForm action={deleteMessage} id={m.id} message="Delete this message?" />}
              </div>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm" lang="hi">{m.message}</p>
          </li>
        ))}
        {messages.length === 0 && <li className="rounded-lg bg-surface p-8 text-center text-muted">No messages.</li>}
      </ul>
    </div>
  );
}
