import type { Metadata } from "next";
import Link from "next/link";
import { Empty } from "@/components/job-row";
import { WorkCard } from "@/components/worker";
import { listWorkers } from "@/lib/services/workers";

export const metadata: Metadata = { title: "Find workers" };
export default async function Workers({ searchParams }: PageProps<"/workers">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const workers = await listWorkers(query);
  return (
    <div className="wrap py-10 sm:py-14">
      <h1 className="title">Find workers</h1>
      <p className="mt-4 max-w-prose text-lg">Each stamp is a job someone finished. A filled stamp means that employer would hire them again.</p>
      <form className="mt-7 flex max-w-xl gap-2 rounded-xl bg-paper p-3"><input name="q" defaultValue={query} aria-label="Skill or area" placeholder="Skill or area" className="input" /><button className="btn">Search</button></form>
      {workers.length ? <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{workers.map((w) => <li key={w.id}><WorkCard worker={w} sample className="h-full" /></li>)}</ul>
        : <div className="mt-10"><Empty title="Nobody matches that yet">Try one skill or one area, or <Link href="/workers" className="link">see everyone</Link>.</Empty></div>}
    </div>
  );
}
