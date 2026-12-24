import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Reviews } from "@/components/reviews";
import { Portrait, Skills, Stamps } from "@/components/worker";
import { getWorker } from "@/lib/services/workers";
import { getViewer } from "@/lib/session";
import { uuid } from "@/lib/validation";

const load = cache(async (id: string) => (uuid.safeParse(id).success ? getWorker(await getViewer(), id) : null));
export async function generateMetadata({ params }: PageProps<"/workers/[id]">): Promise<Metadata> {
  const w = await load((await params).id);
  return w ? { title: `${w.firstName} ${w.initial}., ${w.headline || "worker"}` } : { title: "Worker not found" };
}

export default async function WorkerPage({ params }: PageProps<"/workers/[id]">) {
  const [w, viewer] = [await load((await params).id), await getViewer()];
  if (!w) notFound();
  return (
    <>
      <div className="on-dark bg-olive text-paper">
        <div className="wrap grid items-end gap-8 pt-10 sm:grid-cols-[18rem_1fr] sm:pt-14">
          <Portrait portrait={w.portrait} first={w.firstName} last={w.initial} className="h-72 rounded-t-2xl text-6xl max-sm:order-2" />
          <div className="sm:pb-10">
            <h1 className="sign text-6xl sm:text-7xl">{w.firstName} {w.initial}.</h1>
            <p className="mt-3 text-xl font-semibold">{w.headline || "Worker on Jijenge"}</p>
            {w.area && <p className="mt-1">{w.area}</p>}
            {w.kind === "sample" && <p className="mt-1">Sample profile</p>}
          </div>
        </div>
      </div>
      <div className="wrap grid gap-10 py-10 sm:grid-cols-[18rem_1fr]">
        <aside className="grid content-start gap-7">
          <div><h2 className="heading mb-3">Record</h2><Stamps stats={w.stats} /></div>
          {w.skills.length > 0 && <div><h2 className="heading mb-3">Skills</h2><Skills skills={w.skills} /></div>}
          {viewer?.id === w.id && <Link href="/settings" className="btn btn-line">Edit your card</Link>}
        </aside>
        <div>
          {w.bio && <p className="mb-10 max-w-prose whitespace-pre-line text-xl leading-relaxed">{w.bio}</p>}
          <h2 className="heading mb-4">What employers said</h2>
          {w.reviews.length ? <Reviews reviews={w.reviews} /> : <p>No reviews yet. They appear after the first finished job.</p>}
        </div>
      </div>
    </>
  );
}
