import { requireAdmin } from "@/lib/auth";
import { ActionForm, ConfirmForm, SubmitButton, inputCls, labelCls } from "@/components/admin/forms";
import { addStaff, removeStaff, saveAuthorProfile, setUserRole } from "../../actions";
import type { Profile } from "@/lib/types";
import { adminDate } from "@/lib/utils";

export default async function UsersPage() {
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("news_profiles").select("*").order("created_at");
  const users = (data as Profile[] | null) ?? [];

  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-extrabold">Team &amp; authors</h1>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="mb-1 font-bold">Add someone to the news team</h2>
        <p className="mb-4 text-sm text-muted">
          They need a login in this Supabase project first (Dashboard → Authentication → Add user). <b>Reporters</b> write drafts
          and submit them for review; <b>editors</b> publish and manage the homepage, categories, pages and menus; <b>admins</b>
          also manage ad slots, site settings and the team.
        </p>
        <ActionForm action={addStaff} resetOnSuccess className="flex flex-wrap items-start gap-2">
          <input name="email" type="email" required placeholder="email@example.com" aria-label="Email" className={`${inputCls} max-w-xs`} />
          <select name="role" defaultValue="editor" aria-label="Role" className={`${inputCls} w-auto`}>
            <option value="reporter">Reporter</option>
            <option value="editor">Editor</option>
            <option value="admin">Admin</option>
          </select>
          <SubmitButton className="min-h-10">Add</SubmitButton>
        </ActionForm>
      </section>

      <section className="space-y-4">
        {users.map((u) => (
          <div key={u.id} data-row className="rounded-lg border border-line bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{u.full_name ?? u.email}</p>
                <p className="text-xs text-muted">{u.email} · joined {adminDate(u.created_at)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {u.id === user.id ? (
                  <span className="text-sm font-semibold capitalize">{u.role} (you)</span>
                ) : (
                  <>
                    <form action={setUserRole} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <select name="role" defaultValue={u.role} aria-label="Role" className={`${inputCls} w-auto py-1.5`}>
                        <option value="reporter">Reporter</option>
                        <option value="editor">Editor</option>
                        <option value="admin">Admin</option>
                      </select>
                      <SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">Save role</SubmitButton>
                    </form>
                    <ConfirmForm
                      action={removeStaff}
                      id={u.id}
                      label="Remove"
                      message={`Remove ${u.email} from the news team? Their login account is kept.`}
                    />
                  </>
                )}
              </div>
            </div>

            <details className="mt-4 rounded-md border border-line p-3">
              <summary className="cursor-pointer text-sm font-semibold">
                Public author profile {u.slug ? <span className="font-normal text-muted">— /author/{u.slug}</span> : <span className="font-normal text-muted">— not set up</span>}
              </summary>
              <ActionForm action={saveAuthorProfile} className="mt-3 grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="id" value={u.id} />
                <div>
                  <label className={labelCls} htmlFor={`name-${u.id}`}>Display name (as shown on stories)</label>
                  <input id={`name-${u.id}`} name="full_name" lang="hi" required defaultValue={u.full_name ?? ""} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls} htmlFor={`slug-${u.id}`}>Profile URL slug</label>
                  <input id={`slug-${u.id}`} name="slug" defaultValue={u.slug ?? ""} placeholder="e.g. rahul-sharma" className={`${inputCls} font-mono`} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls} htmlFor={`avatar-${u.id}`}>Photo URL</label>
                  <input id={`avatar-${u.id}`} name="avatar_url" type="url" defaultValue={u.avatar_url ?? ""} placeholder="https://…" className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls} htmlFor={`bio-${u.id}`}>Short bio (Hindi)</label>
                  <textarea id={`bio-${u.id}`} name="bio" lang="hi" rows={2} defaultValue={u.bio ?? ""} className={inputCls} />
                </div>
                <div><SubmitButton variant="secondary">Save profile</SubmitButton></div>
              </ActionForm>
            </details>
          </div>
        ))}
      </section>
    </div>
  );
}
