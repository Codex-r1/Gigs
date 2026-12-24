import { deleteAccountAction, passwordAction, profileAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/form";
import { myEmployerProfile, myWorkerProfile } from "@/lib/services/workers";
import { requireViewer } from "@/lib/session";

export const metadata = { title: "Settings" };
export default async function Settings({ searchParams }: PageProps<"/settings">) {
  const viewer = await requireViewer("/settings");
  const welcome = (await searchParams).welcome === "1";
  const [w, e] = await Promise.all([viewer.role === "worker" ? myWorkerProfile(viewer) : null, viewer.role === "employer" ? myEmployerProfile(viewer) : null]);
  const names = <><Field name="firstName" label="First name" defaultValue={viewer.firstName} autoComplete="given-name" /><Field name="lastName" label="Last name" defaultValue={viewer.lastName} autoComplete="family-name" /></>;
  const phone = <Field name="phone" label="Phone" type="tel" hint="Shared only after a hire." defaultValue={(w ?? e)?.phone} autoComplete="tel" />;
  return (
    <div className="wrap max-w-3xl! py-10 sm:py-14">
      <h1 className="title">{welcome ? `Welcome, ${viewer.firstName}` : "Settings"}</h1>
      {welcome && <p className="mt-4 text-lg">{viewer.role === "worker" ? "Fill in your work card. Employers see it when you apply." : "Tell workers who they would be working for."}</p>}
      {viewer.role === "worker" && (
        <ActionForm action={profileAction} className="panel mt-7 grid gap-6 sm:grid-cols-2">
          <h2 className="heading sm:col-span-2">Your work card</h2>{names}
          <Field name="headline" label="What do you do?" placeholder="House cleaner" defaultValue={w?.headline} maxLength={80} />
          <Field name="area" label="Area" placeholder="South B, Nairobi" defaultValue={w?.area} maxLength={80} />
          <Field className="sm:col-span-2" name="skills" label="Skills" hint="Separate with commas. These are matched against jobs." placeholder="deep cleaning, laundry" defaultValue={w?.skills.join(", ")} />
          <Field className="sm:col-span-2" name="bio" label="About your work" rows={5} maxLength={1000} defaultValue={w?.bio} />
          {phone}
          {viewer.kind !== "demo" && <label className="flex gap-3 sm:col-span-2"><input type="checkbox" name="listed" defaultChecked={w?.listed} className="mt-1 size-5 shrink-0 accent-ink" /><span><strong>Show my card in Find workers</strong><br />Anyone can then see your first name, area, skills and reviews.</span></label>}
          <div className="sm:col-span-2"><Submit>Save profile</Submit></div>
        </ActionForm>
      )}
      {viewer.role === "employer" && (
        <ActionForm action={profileAction} className="panel mt-7 grid gap-6 sm:grid-cols-2">
          <h2 className="heading sm:col-span-2">Your details</h2>{names}
          <Field name="businessName" label="Business name" hint="Leave empty to use your first name." defaultValue={e?.businessName} maxLength={80} />
          {phone}
          <Field name="area" label="Area" defaultValue={e?.area} maxLength={80} />
          <Field className="sm:col-span-2" name="about" label="About you" rows={4} maxLength={1000} defaultValue={e?.about} />
          <div className="sm:col-span-2"><Submit>Save profile</Submit></div>
        </ActionForm>
      )}
      {viewer.kind === "real" && <>
        <ActionForm action={passwordAction} className="panel mt-6 grid gap-6">
          <h2 className="heading">Change password</h2>
          <Field name="currentPassword" label="Current password" type="password" autoComplete="current-password" />
          <Field name="newPassword" label="New password" hint="At least 10 characters. Your other devices will be logged out." type="password" autoComplete="new-password" />
          <div><Submit>Change password</Submit></div>
        </ActionForm>
        {viewer.role !== "admin" && <ActionForm action={deleteAccountAction} confirm="Delete your account for good?" className="panel mt-6 grid gap-6">
          <div><h2 className="heading">Delete account</h2><p className="mt-2">This removes your profile, {viewer.role === "worker" ? "applications and reviews" : "jobs and their applications"}. It can&rsquo;t be undone.</p></div>
          <Field name="password" label="Your password" type="password" autoComplete="current-password" />
          <div><Submit className="btn btn-danger">Delete account</Submit></div>
        </ActionForm>}
      </>}
    </div>
  );
}
