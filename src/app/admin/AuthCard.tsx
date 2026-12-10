import { Logo } from "@/components/site/Logo";

/** The centred card used by the login, code and two-step setup pages. */
export function AuthCard({ title, intro, children }: { title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-xl shadow-black/5 sm:max-w-md sm:p-9">
        <div className="flex justify-center"><Logo priority className="h-12 sm:h-14" alt="Khabar Hartaraf" /></div>
        <h1 className="mt-6 text-center text-xl font-bold">{title}</h1>
        {intro && <p className="mb-7 mt-1 text-center text-sm text-muted">{intro}</p>}
        {children}
      </div>
    </main>
  );
}
