import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteJobAction, hireAction, jobStatusAction, rateAction, rejectAction } from "@/app/actions";
import { ActionForm, Choices, Field, Submit } from "@/components/form";
import { Empty } from "@/components/job-row";
import { Contact, Status } from "@/components/status";
import { Portrait, Skills, Stamps } from "@/components/worker";
import { pay, plural } from "@/lib/format";
import { applicantsFor } from "@/lib/services/applications";
import { requireViewer } from "@/lib/session";
import { uuid } from "@/lib/validation";

export const metadata = { title: "Applicants" };
export default async function Applicants({ params }: PageProps<"/dashboard/jobs/[id]">) {
  const { id } = await params;
  const viewer = await requireViewer(`/dashboard/jobs/${id}`);
  const found = uuid.safeParse(id).success ? await applicantsFor(viewer, id) : null;
  if (!found) notFound();
  const { job, applicants } = found;
  return (
    <div className="wrap py-10 sm:py-14">
      <p className="mb-4"><Link href="/dashboard" className="link">All your jobs</Link></p>
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div><h1 className="title">{job.title}</h1><p className="mt-3 mb-3 text-lg">{job.area}, {pay(job.pay, job.payUnit)}</p><Status value={job.status} /></div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/jobs/${job.id}/edit`} className="btn btn-line">Edit</Link>
          <ActionForm action={jobStatusAction}><input type="hidden" name="id" value={job.id} /><input type="hidden" name="status" value={job.status === "open" ? "closed" : "open"} /><Submit className="btn btn-line">{job.status === "open" ? "Close job" : "Reopen job"}</Submit></ActionForm>
          <ActionForm action={deleteJobAction} confirm="Delete this job and its applications? Ratings you gave stay on workers' cards."><input type="hidden" name="id" value={job.id} /><Submit className="btn btn-danger">Delete</Submit></ActionForm>
        </div>
      </div>
      <h2 className="heading mt-12 mb-4">{plural(applicants.length, "applicant")}</h2>
      {!applicants.length && <Empty title="Nobody has applied yet">Clear pay and a short, specific description bring the most replies. You can also <Link href="/workers" className="link">browse workers</Link>.</Empty>}
      <ul className="grid gap-4">
        {applicants.map((a) => (
          <li key={a.id} className="panel grid gap-6 md:grid-cols-[9rem_1fr_15rem]">
            <Portrait portrait={a.portrait} first={a.firstName} last={a.lastName} className="h-36 rounded-lg text-3xl max-md:w-36" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3"><h3 className="sign text-3xl"><Link href={`/workers/${a.workerId}`} className="underline-offset-4 hover:underline">{a.firstName} {a.email ? a.lastName : `${a.lastName[0]}.`}</Link></h3><Status value={a.status} /></div>
              <p className="mt-1 text-moss">{[a.headline, a.area].filter(Boolean).join(", ")}</p>
              <p className="mt-4 max-w-prose whitespace-pre-line text-lg">{a.message}</p>
              {a.status === "accepted" && <Contact name={a.firstName} email={a.email} phone={a.phone} />}
              {a.status === "rejected" && a.reviewNote && <p className="mt-4 border-l-4 border-line pl-4">You wrote: {a.reviewNote}</p>}
              {a.status === "completed" && a.myScore && <p className="mt-4 border-l-4 border-lime pl-4">You gave {a.myScore} out of 5: {a.myFeedback}</p>}
              {a.status === "pending" && (
                <div className="mt-5 flex flex-wrap items-start gap-3">
                  <ActionForm action={hireAction} confirm={`Hire ${a.firstName}? You will each see the other's phone and email.`}><input type="hidden" name="id" value={a.id} /><Submit>Hire {a.firstName}</Submit></ActionForm>
                  <details className="group open:w-full"><summary className="btn btn-line">Say no</summary>
                    <ActionForm action={rejectAction} className="mt-4"><input type="hidden" name="id" value={a.id} /><Field name="reviewNote" label={`Tell ${a.firstName} why`} hint="They will see this." rows={3} maxLength={500} /><Submit className="btn mt-3">Send answer</Submit></ActionForm>
                  </details>
                </div>
              )}
              {a.status === "accepted" && (
                <details className="mt-5"><summary className="btn">Finish and rate</summary>
                  <ActionForm action={rateAction} className="mt-5 grid gap-5"><input type="hidden" name="id" value={a.id} />
                    <Choices row legend="Score out of 5" name="score" options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))} />
                    <Choices row legend={`Would you hire ${a.firstName} again?`} name="recommended" options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
                    <Field name="feedback" label="How did it go?" hint="This appears on their public work card." rows={3} maxLength={1000} />
                    <div><Submit>Stamp their card</Submit></div>
                  </ActionForm>
                </details>
              )}
            </div>
            <div className="grid content-start gap-5">
              <Stamps stats={a.stats} />
              {job.skills.length > 0 && <div><p className="mb-2 font-semibold">Has {a.matched.length} of {plural(job.skills.length, "skill")}</p><Skills skills={job.skills} matched={a.matched} /></div>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
