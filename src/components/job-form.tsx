import { saveJobAction } from "@/app/actions";
import { CATEGORIES, PAY_UNITS } from "@/lib/constants";
import { ActionForm, Field, Submit } from "./form";

type Job = { id: string; title: string; description: string; category: string; area: string; pay: number; payUnit: string; skills: string[] };
export function JobForm({ job }: { job?: Job }) {
  return (
    <ActionForm action={saveJobAction} className="panel mt-7 grid gap-6 sm:grid-cols-2">
      {job && <input type="hidden" name="id" value={job.id} />}
      <Field className="sm:col-span-2" name="title" label="What do you need done?" placeholder="Fix a leaking kitchen tap" defaultValue={job?.title} maxLength={90} />
      <Field name="category" label="Category" defaultValue={job?.category ?? ""}><option value="" disabled>Choose one</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Field>
      <Field name="area" label="Where?" placeholder="Kilimani, Nairobi" defaultValue={job?.area} maxLength={80} />
      <Field name="pay" label="Pay in KES" inputMode="numeric" placeholder="1500" defaultValue={job?.pay} />
      <Field name="payUnit" label="Paid" defaultValue={job?.payUnit ?? "day"}>{PAY_UNITS.map((u) => <option key={u} value={u}>{u === "job" ? "For the whole job" : `Per ${u}`}</option>)}</Field>
      <Field className="sm:col-span-2" name="description" label="Describe the work" hint="How long it takes, what you provide, and what they should bring. Leave out your address and phone number." rows={7} maxLength={3000} defaultValue={job?.description} />
      <Field className="sm:col-span-2" name="skills" label="Useful skills" hint="Separate with commas. Applicants are ranked by how many they have." placeholder="plumbing, own tools" defaultValue={job?.skills.join(", ")} />
      <div className="sm:col-span-2"><Submit>{job ? "Save changes" : "Post job"}</Submit></div>
    </ActionForm>
  );
}
