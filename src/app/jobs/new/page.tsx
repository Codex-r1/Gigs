import { redirect } from "next/navigation";
import { JobForm } from "@/components/job-form";
import { requireViewer } from "@/lib/session";

export const metadata = { title: "Post a job" };
export default async function NewJob() {
  if ((await requireViewer("/jobs/new")).role !== "employer") redirect("/dashboard");
  return <div className="wrap max-w-3xl! py-10 sm:py-14"><h1 className="title">Post a job</h1><JobForm /></div>;
}
