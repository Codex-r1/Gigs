import Link from "next/link";
import { ago, kes } from "@/lib/format";
import type { JobRow as Job } from "@/lib/services/jobs";

export function JobRow({ job }: { job: Job }) {
  return (
    <li className="group relative grid gap-x-6 gap-y-1 border-b border-line py-5 sm:grid-cols-[1fr_auto]">
      <div>
        <h3 className="text-xl font-bold leading-snug"><Link href={`/jobs/${job.id}`} className="decoration-lime decoration-4 underline-offset-4 after:absolute after:inset-0 group-hover:underline">{job.title}</Link></h3>
        <p className="mt-1">{job.employerName} in {job.area}</p>
        <p className="mt-1 text-sm text-moss">Posted {ago(job.createdAt)}{job.employerKind === "sample" && ", sample listing"}{job.status === "closed" && ", now closed"}</p>
      </div>
      <p className="sm:text-right"><span className="sign text-2xl">{kes(job.pay)}</span> <span className="text-moss sm:block">{job.payUnit === "job" ? "for the job" : `per ${job.payUnit}`}</span></p>
    </li>
  );
}

export const Empty = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="rounded-xl border-2 border-dashed border-moss/50 px-6 py-10">
    <h3 className="heading">{title}</h3><div className="mt-2 max-w-prose">{children}</div>
  </div>
);
