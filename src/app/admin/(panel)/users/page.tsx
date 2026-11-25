import { requireAdmin } from "@/lib/auth";
import { ActionForm, ConfirmForm, SubmitButton, inputCls } from "@/components/admin/forms";
import { addStaff, removeStaff, setUserRole } from "../../actions";
import type { Profile } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export default async function UsersPage() {
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("news_profiles").select("*").order("created_at");
  const users = (data as Profile[] | null) ?? [];

  return (
    <div className="max-w-4xl space-y-5">
      <h1 className="text-2xl font-extrabold">न्यूज़ टीम</h1>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="mb-1 font-bold">टीम में जोड़ें</h2>
        <p className="mb-4 text-sm text-muted">
          व्यक्ति का Supabase में लॉगिन होना चाहिए (Dashboard → Authentication → Add user)। यहाँ उसका ईमेल
          डालें। <b>editor</b> खबरें लिख/एडिट कर सकता है; <b>admin</b> सेटिंग्स और टीम भी संभाल सकता है।
        </p>
        <ActionForm action={addStaff} resetOnSuccess className="flex flex-wrap items-start gap-2">
          <input name="email" type="email" required placeholder="email@example.com" className={`${inputCls} max-w-xs`} />
          <select name="role" defaultValue="editor" className={`${inputCls} w-auto`}>
            <option value="editor">editor</option>
            <option value="admin">admin</option>
          </select>
          <SubmitButton>जोड़ें</SubmitButton>
        </ActionForm>
      </section>

      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[600px] text-sm">
          <thead className="border-b border-line bg-page text-left text-muted">
            <tr>
              <th className="px-4 py-2.5 font-semibold">नाम / ईमेल</th>
              <th className="px-4 py-2.5 font-semibold">जुड़े</th>
              <th className="px-4 py-2.5 font-semibold">रोल</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold">{u.full_name}</p>
                  <p className="text-xs text-muted">{u.email}</p>
                </td>
                <td className="px-4 py-3 text-muted">{formatDate(u.created_at)}</td>
                <td className="px-4 py-3">
                  {u.id === user.id ? (
                    <span className="font-semibold">{u.role} (आप)</span>
                  ) : (
                    <form action={setUserRole} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <select name="role" defaultValue={u.role} className={`${inputCls} w-auto py-1.5`}>
                        <option value="editor">editor</option>
                        <option value="admin">admin</option>
                      </select>
                      <SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">सेव</SubmitButton>
                    </form>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {u.id !== user.id && (
                    <ConfirmForm
                      action={removeStaff}
                      id={u.id}
                      label="टीम से हटाएँ"
                      message={`${u.email} की न्यूज़ एडमिन एक्सेस हटाएँ? (उनका लॉगिन अकाउंट बना रहेगा)`}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
