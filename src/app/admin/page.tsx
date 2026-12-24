import Link from "next/link";
import { notFound } from "next/navigation";
import { removeJobAction, removeUserAction, suspendAction } from "@/app/actions";
import { ActionForm, Submit } from "@/components/form";
import { Status } from "@/components/status";
import { overview } from "@/lib/services/admin";
import { requireViewer } from "@/lib/session";

export const metadata = { title: "Admin", robots: { index: false } };
export default async function Admin({ searchParams }: PageProps<"/admin">) {
  const viewer = await requireViewer("/admin");
  if (viewer.role !== "admin") notFound();
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const o = await overview(viewer, query);
  return (
    <div className="wrap py-10 sm:py-14">
      <h1 className="title">Admin</h1>
      <p className="mt-4 text-lg">{o.users} real accounts, {o.jobs} open jobs and {o.applications} applications. Sample and demo activity is not counted.</p>
      <div className="mt-10 flex flex-wrap items-end justify-between gap-4"><h2 className="heading">People</h2><form className="flex gap-2"><input name="q" defaultValue={query} aria-label="Name or email" placeholder="Name or email" className="input" /><button className="btn">Search</button></form></div>
      <ul className="mt-4 border-t border-line">
        {o.people.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line py-3">
            <div><p className="font-bold">{u.firstName} {u.lastName}{u.suspended && <span className="text-clay"> (suspended)</span>}</p><p className="text-sm text-moss">{u.email}, {u.kind === "sample" ? `sample ${u.role}` : u.role}</p></div>
            {u.role !== "admin" && <div className="flex gap-2">
              <ActionForm action={suspendAction}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="suspended" value={u.suspended ? "no" : "yes"} /><Submit className="btn btn-line">{u.suspended ? "Restore" : "Suspend"}</Submit></ActionForm>
              <ActionForm action={removeUserAction} confirm={`Delete ${u.firstName} ${u.lastName} and everything they posted?`}><input type="hidden" name="id" value={u.id} /><Submit className="btn btn-danger">Delete</Submit></ActionForm>
            </div>}
          </li>
        ))}
      </ul>
      <h2 className="heading mt-14">Jobs</h2>
      <ul className="mt-4 border-t border-line">
        {o.listings.map((j) => (
          <li key={j.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line py-3">
            <div><p className="font-bold"><Link href={`/jobs/${j.id}`} className="hover:underline">{j.title}</Link></p><p className="text-sm text-moss">{j.area}{j.kind === "sample" && ", sample"}</p></div>
            <div className="flex items-center gap-4"><Status value={j.status} /><ActionForm action={removeJobAction} confirm={`Delete "${j.title}"?`}><input type="hidden" name="id" value={j.id} /><Submit className="btn btn-danger">Delete</Submit></ActionForm></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
