import { notFound } from "next/navigation";
import { JobForm } from "@/components/job-form";
import { getJob } from "@/lib/services/jobs";
import { requireViewer } from "@/lib/session";
import { uuid } from "@/lib/validation";

export const metadata = { title: "Edit job" };
export default async function EditJob({ params }: PageProps<"/jobs/[id]/edit">) {
  const { id } = await params;
  const viewer = await requireViewer();
  const job = uuid.safeParse(id).success ? await getJob(viewer, id) : null;
  if (!job || job.employerId !== viewer.id) notFound();
  return <div className="wrap max-w-3xl! py-10 sm:py-14"><h1 className="title">Edit job</h1><JobForm job={job} /></div>;
}
