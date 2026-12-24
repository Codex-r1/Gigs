import Image from "next/image";
import Link from "next/link";
import type { WorkerStats } from "@/lib/services/workers";
import { plural } from "@/lib/format";

const sizes: Record<string, [number, number]> = { hardhat: [454, 615], scarf: [440, 525], farmhat: [673, 737], moustache: [378, 519] };

/** Sample portraits come from the project's own illustration. Everyone else gets initials. */
export function Portrait({ portrait, first, last, className = "" }: { portrait: string | null; first: string; last: string; className?: string }) {
  const size = portrait ? sizes[portrait] : undefined;
  return (
    <div className={`relative flex items-end justify-center overflow-hidden bg-lime ${className}`}>
      {size ? <Image src={`/img/${portrait}.webp`} alt="" width={size[0]} height={size[1]} className="h-[92%] w-auto max-w-none" />
        : <span aria-hidden className="sign self-center text-[2em]">{first[0]}{last[0]}</span>}
    </div>
  );
}

/** The work card's record: one stamp per finished job, filled when that employer would hire them again. */
export function Stamps({ stats, dark }: { stats: WorkerStats | null; dark?: boolean }) {
  if (!stats) return <p className={dark ? "" : "text-moss"}>No finished jobs yet</p>;
  const shown = Math.min(stats.jobsDone, 10);
  const filled = Math.round((stats.recommended / stats.jobsDone) * shown);
  return (
    <div>
      <div aria-hidden className="flex flex-wrap gap-1.5">
        {Array.from({ length: shown }, (_, i) => (
          <span key={i} className={`grid size-6 place-items-center rounded-full border-2 border-ink text-xs font-black ${i < filled ? "bg-lime" : ""}`} style={{ rotate: `${(i * 37) % 24 - 12}deg` }}>{i < filled ? "✓" : ""}</span>
        ))}
      </div>
      <p className="mt-2 text-sm"><strong className="font-bold">{stats.score.toFixed(1)} out of 5</strong> from {plural(stats.jobsDone, "finished job")}. {stats.recommended} would hire again.</p>
    </div>
  );
}

type CardWorker = { id: string; firstName: string; initial: string; headline: string; area: string; portrait: string | null; stats: WorkerStats | null; kind: string };

export function WorkCard({ worker, className = "", sample }: { worker: CardWorker; className?: string; sample?: boolean }) {
  return (
    <Link href={`/workers/${worker.id}`} className={`group block overflow-hidden rounded-2xl bg-paper text-ink ${className}`}>
      <div className="relative">
        <Portrait portrait={worker.portrait} first={worker.firstName} last={worker.initial} className="h-56 text-5xl" />
        {/* the slot a lanyard goes through */}
        <span aria-hidden className="absolute left-1/2 top-3 h-2.5 w-14 -translate-x-1/2 rounded-full bg-deep" />
      </div>
      <div className="p-5">
        <h3 className="sign text-3xl underline-offset-4 group-hover:underline">{worker.firstName} {worker.initial}.</h3>
        <p className="mt-1.5 font-semibold">{worker.headline}</p>
        <p className="mb-4 text-moss">{worker.area}</p>
        <Stamps stats={worker.stats} />
        {sample && worker.kind === "sample" && <p className="mt-3 text-sm text-moss">Sample profile</p>}
      </div>
    </Link>
  );
}

export const Skills = ({ skills, matched }: { skills: readonly string[]; matched?: string[] }) => (
  <ul className="flex flex-wrap gap-2">
    {skills.map((s) => <li key={s} className={`rounded-md px-2.5 py-1 text-sm font-medium first-letter:uppercase ${matched?.includes(s) ? "bg-lime" : "bg-ink/9"}`}>{s}{matched?.includes(s) && <span className="sr-only"> (match)</span>}</li>)}
  </ul>
);
