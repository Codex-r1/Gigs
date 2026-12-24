import type { Metadata } from "next";
import Link from "next/link";
import { Empty, JobRow } from "@/components/job-row";
import { CATEGORIES } from "@/lib/constants";
import { plural } from "@/lib/format";
import { listJobs } from "@/lib/services/jobs";
import { getViewer } from "@/lib/session";

export const metadata: Metadata = { title: "Find work" };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const num = (v?: string) => (v && /^\d{1,7}$/.test(v) ? Number(v) : undefined);

export default async function Jobs({ searchParams }: PageProps<"/jobs">) {
  const p = await searchParams;
  const f = { q: one(p.q), area: one(p.area), category: one(p.category), minPay: num(one(p.minPay)), page: num(one(p.page)) };
  const { rows, total, page, pages } = await listJobs(await getViewer(), f);
  const href = (n: number) => `/jobs?${new URLSearchParams(Object.entries({ ...f, page: n }).flatMap(([k, v]) => (v ? [[k, String(v)]] : [])))}`;
  const filtered = Boolean(f.q || f.area || f.category || f.minPay);
  return (
    <div className="wrap py-10 sm:py-14">
      <h1 className="title">Find work</h1>
      <form className="mt-7 grid gap-2 rounded-xl bg-paper p-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_.8fr_auto]">
        <input name="q" defaultValue={f.q} aria-label="Kind of work" placeholder="What can you do?" className="input" />
        <input name="area" defaultValue={f.area} aria-label="Area" placeholder="Area" className="input" />
        <select name="category" defaultValue={f.category ?? ""} aria-label="Category" className="input max-sm:hidden"><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <input name="minPay" defaultValue={f.minPay} aria-label="Lowest pay in KES" placeholder="Lowest pay" inputMode="numeric" className="input max-sm:hidden" />
        <button className="btn sm:col-span-2 lg:col-span-1">Search</button>
      </form>
      <p className="mt-8 flex flex-wrap gap-x-4 border-b border-line pb-3 font-semibold" aria-live="polite">{plural(total, "open job")}{filtered && <Link href="/jobs" className="link">Clear search</Link>}</p>
      {rows.length ? <ul>{rows.map((j) => <JobRow key={j.id} job={j} />)}</ul>
        : <div className="mt-6"><Empty title="Nothing matches that yet">Try a wider area, or <Link href="/jobs" className="link">see every open job</Link>.</Empty></div>}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-8 flex items-center gap-4">
          {page > 1 && <Link href={href(page - 1)} className="btn btn-line">Previous</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link href={href(page + 1)} className="btn btn-line">Next</Link>}
        </nav>
      )}
    </div>
  );
}
