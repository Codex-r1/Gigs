import Link from "next/link";
import { redirect } from "next/navigation";
import { withdrawAction } from "@/app/actions";
import { ActionForm, Submit } from "@/components/form";
import { Empty, JobRow } from "@/components/job-row";
import { Reviews } from "@/components/reviews";
import { Contact, Status } from "@/components/status";
import { WorkCard } from "@/components/worker";
import { ago, pay, plural } from "@/lib/format";
import { myApplications } from "@/lib/services/applications";
import type { Viewer } from "@/lib/services/auth";
import { myJobs, savedJobs } from "@/lib/services/jobs";
import { getWorker } from "@/lib/services/workers";
import { requireViewer } from "@/lib/session";

export const metadata = { title: "Dashboard" };
export default async function Dashboard() {
  const viewer = await requireViewer("/dashboard");
  if (viewer.role === "admin") redirect("/admin");
  return <div className="wrap py-10 sm:py-14">{viewer.role === "worker" ? <Worker viewer={viewer} /> : <Employer viewer={viewer} />}</div>;
}

async function Worker({ viewer }: { viewer: Viewer }) {
  const [apps, saved, me] = await Promise.all([myApplications(viewer), savedJobs(viewer), getWorker(viewer, viewer.id)]);
  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_19rem]">
      <div className="min-w-0">
        <h1 className="title">Your applications</h1>
        {apps.length ? (
          <ul className="mt-7 grid gap-4">
            {apps.map((a) => (
              <li key={a.id} className="panel">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h2 className="text-xl font-bold"><Link href={`/jobs/${a.jobId}`} className="underline-offset-4 hover:underline">{a.title}</Link></h2>
                    <p className="mt-1">{a.employerName} in {a.area}, {pay(a.pay, a.payUnit)}</p><p className="mt-1 text-sm text-moss">Applied {ago(a.createdAt)}</p></div>
                  <Status value={a.status} />
                </div>
                {a.contactEmail && a.status === "accepted" && <Contact name={a.contactName} email={a.contactEmail} phone={a.contactPhone} />}
                {a.status === "rejected" && a.reviewNote && <p className="mt-4 border-l-4 border-line pl-4">{a.reviewNote}</p>}
                {a.status === "pending" && <ActionForm action={withdrawAction} confirm="Withdraw this application?" className="mt-3"><input type="hidden" name="id" value={a.id} /><Submit className="link min-h-11">Withdraw</Submit></ActionForm>}
              </li>
            ))}
          </ul>
        ) : <div className="mt-7"><Empty title="You haven't applied yet">Find something you can do this week. <Link href="/jobs" className="link">See open jobs</Link></Empty></div>}
        <h2 className="heading mt-14 mb-3">Saved jobs</h2>
        {saved.length ? <ul className="border-t border-line">{saved.map((j) => <JobRow key={j.id} job={j} />)}</ul> : <p>Jobs you save for later show up here.</p>}
        {me && me.reviews.length > 0 && <><h2 className="heading mt-14 mb-4">What employers said</h2><Reviews reviews={me.reviews} /></>}
      </div>
      <aside className="max-lg:max-w-xs">
        <h2 className="heading mb-4">Your work card</h2>
        {me && <WorkCard worker={me} />}
        <Link href="/settings" className="btn btn-line mt-4 w-full">Edit your card</Link>
      </aside>
    </div>
  );
}

async function Employer({ viewer }: { viewer: Viewer }) {
  const jobs = await myJobs(viewer);
  const waiting = jobs.reduce((n, j) => n + j.pending, 0);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div><h1 className="title">Your jobs</h1>{jobs.length > 0 && <p className="mt-3 text-lg">{waiting ? `${plural(waiting, "person is", "people are")} waiting for your answer.` : "Nobody is waiting for an answer."}</p>}</div>
        <Link href="/jobs/new" className="btn">Post a job</Link>
      </div>
      {jobs.length ? (
        <ul className="mt-8 border-t border-line">
          {jobs.map((j) => (
            <li key={j.id} className="group relative grid items-center gap-x-8 gap-y-3 border-b border-line py-5 sm:grid-cols-[1fr_auto_9rem]">
              <div><h2 className="text-xl font-bold"><Link href={`/dashboard/jobs/${j.id}`} className="decoration-lime decoration-4 underline-offset-4 after:absolute after:inset-0 group-hover:underline">{j.title}</Link></h2>
                <p className="mt-1">{j.area}, {pay(j.pay, j.payUnit)}</p><p className="mt-1 text-sm text-moss">Posted {ago(j.createdAt)}</p></div>
              <Status value={j.status} />
              <p className="sm:text-right"><span className="font-bold">{plural(j.applicants, "applicant")}</span>{j.pending > 0 && <span className="block text-sm">{j.pending} waiting</span>}{j.hired > 0 && <span className="block text-sm">{j.hired} hired</span>}</p>
            </li>
          ))}
        </ul>
      ) : <div className="mt-8"><Empty title="Post your first job">Say what needs doing and what you pay. <Link href="/jobs/new" className="link">Post a job</Link></Empty></div>}
    </>
  );
}
