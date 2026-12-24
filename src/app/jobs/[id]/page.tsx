import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { applyAction, bookmarkAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/form";
import { Skills } from "@/components/worker";
import { ago, kes, pay } from "@/lib/format";
import { applicationFor } from "@/lib/services/applications";
import { getJob, isBookmarked } from "@/lib/services/jobs";
import { myWorkerProfile } from "@/lib/services/workers";
import { getViewer } from "@/lib/session";
import { uuid } from "@/lib/validation";

const load = cache(async (id: string) => (uuid.safeParse(id).success ? getJob(await getViewer(), id) : null));

export async function generateMetadata({ params }: PageProps<"/jobs/[id]">): Promise<Metadata> {
  const job = await load((await params).id);
  return job ? { title: job.title, description: `${pay(job.pay, job.payUnit)} in ${job.area}` } : { title: "Job not found" };
}

export default async function JobPage({ params }: PageProps<"/jobs/[id]">) {
  const [job, viewer] = [await load((await params).id), await getViewer()];
  if (!job) notFound();
  const worker = viewer?.role === "worker" ? viewer : null;
  const [applied, saved, profile] = worker ? await Promise.all([applicationFor(worker, job.id), isBookmarked(worker, job.id), myWorkerProfile(worker)]) : [null, false, null];
  const matched = job.skills.filter((s) => profile?.skills.includes(s));

  return (
    <div className="wrap grid gap-10 py-10 sm:py-14 lg:grid-cols-[1.6fr_1fr]">
      <article>
        <h1 className="title">{job.title}</h1>
        <p className="mt-4 text-lg">{job.employerName} in {job.area}</p>
        <p className="mt-1 text-moss">{job.category}, posted {ago(job.createdAt)}</p>
        <p className="mt-6"><span className="sign text-5xl">{kes(job.pay)}</span> <span className="text-lg">{job.payUnit === "job" ? "for the job" : `per ${job.payUnit}`}</span></p>
        <h2 className="heading mt-10">The work</h2>
        <p className="mt-3 max-w-prose whitespace-pre-line text-lg leading-relaxed">{job.description}</p>
        {job.skills.length > 0 && <>
          <h2 className="heading mt-10 mb-3">Useful skills</h2>
          <Skills skills={job.skills} matched={matched} />
          {worker && <p className="mt-3">{matched.length ? `You have ${matched.length} of ${job.skills.length}.` : <>None of these are on your profile. <Link href="/settings" className="link">Update your skills</Link></>}</p>}
        </>}
      </article>
      <aside className="panel self-start">
        {viewer?.id === job.employerId ? <>
          <h2 className="heading">This is your job</h2>
          <p className="mt-2 mb-5">{job.status === "open" ? "It is open and people can apply." : "It is closed, so nobody new can apply."}</p>
          <Link href={`/dashboard/jobs/${job.id}`} className="btn w-full">See who applied</Link>
        </> : job.status === "closed" && !applied ? <>
          <h2 className="heading">This job is closed</h2><p className="mt-2 mb-5">The employer is no longer taking applications.</p><Link href="/jobs" className="btn w-full">See open jobs</Link>
        </> : !viewer ? <>
          <h2 className="heading">Want this job?</h2><p className="mt-2 mb-5">Make a free work card and apply in a few minutes.</p>
          <Link href="/register" className="btn w-full">Join Jijenge</Link>
          <p className="mt-4 text-center">Already joined? <Link href={`/login?next=/jobs/${job.id}`} className="link">Log in</Link></p>
        </> : !worker ? <>
          <h2 className="heading">Only workers can apply</h2><p className="mt-2">You are signed in to an {viewer.role} account.</p>
        </> : <>
          {applied ? <>
            <h2 className="heading">You applied to this job</h2><p className="mt-2 mb-5">Follow the answer on your dashboard.</p><Link href="/dashboard" className="btn w-full">Go to dashboard</Link>
          </> : worker.kind === "real" && job.employerKind === "sample" ? <>
            <h2 className="heading">Sample listing</h2><p className="mt-2">This job shows how Jijenge works. It isn&rsquo;t taking applications.</p>
          </> : (
            <ActionForm action={applyAction}>
              <input type="hidden" name="id" value={job.id} />
              <h2 className="heading mb-4">Apply for this job</h2>
              <Field name="message" label="Why are you right for it?" hint="Mention similar work and when you can start." rows={6} maxLength={1500} />
              <Submit className="btn mt-4 w-full">Send application</Submit>
              <p className="mt-3 text-sm text-moss">Your phone and email stay hidden unless you are hired.</p>
            </ActionForm>
          )}
          <ActionForm action={bookmarkAction} className="mt-3">
            <input type="hidden" name="id" value={job.id} /><input type="hidden" name="saved" value={saved ? "no" : "yes"} />
            <Submit className="btn btn-line w-full">{saved ? "Remove from saved" : "Save for later"}</Submit>
          </ActionForm>
        </>}
      </aside>
    </div>
  );
}
