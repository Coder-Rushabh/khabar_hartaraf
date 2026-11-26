import { requireEditor } from "@/lib/auth";
import { ConfirmForm, SubmitButton } from "@/components/admin/forms";
import { deleteMessage, markMessage } from "../../actions";
import type { ContactMessage } from "@/lib/types";
import { adminDate } from "@/lib/utils";

export const metadata = { title: "Inbox" };

const TOPICS: Record<string, string> = {
  general: "General", "news-tip": "News tip", correction: "Correction", grievance: "Grievance", advertising: "Advertising", careers: "Careers",
};

export default async function InboxPage(props: PageProps<"/admin/inbox">) {
  const { supabase, profile } = await requireEditor();
  const sp = await props.searchParams;
  const topic = (Array.isArray(sp.topic) ? sp.topic[0] : sp.topic) ?? "";
  let req = supabase.from("news_contact_messages").select("*").order("created_at", { ascending: false }).limit(100);
  if (topic) req = req.eq("topic", topic);
  const { data } = await req;
  const messages = (data as ContactMessage[] | null) ?? [];

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Inbox</h1>
        <p className="mt-1 text-sm text-muted">Messages from the contact form on /contact. Grievances must be acknowledged and resolved on time.</p>
      </div>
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
                <p className="text-xs text-muted">{TOPICS[m.topic] ?? m.topic} · {adminDate(m.created_at)}</p>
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
