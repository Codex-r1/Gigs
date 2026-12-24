import Link from "next/link";
import { redirect } from "next/navigation";
import { registerAction } from "@/app/actions";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, Choices, Field, Submit } from "@/components/form";
import { getViewer } from "@/lib/session";

export const metadata = { title: "Join" };
export default async function Register({ searchParams }: PageProps<"/register">) {
  if (await getViewer()) redirect("/dashboard");
  const as = (await searchParams).as === "employer" ? "employer" : "worker";
  return (
    <AuthShell title="Join Jijenge">
      <ActionForm action={registerAction} className="grid gap-5">
        <Choices legend="I want to" name="role" defaultValue={as} options={[{ value: "worker", label: "Find work" }, { value: "employer", label: "Hire someone" }]} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field name="firstName" label="First name" autoComplete="given-name" />
          <Field name="lastName" label="Last name" autoComplete="family-name" />
        </div>
        <Field name="email" label="Email" type="email" autoComplete="email" />
        <Field name="password" label="Password" hint="At least 10 characters. A short sentence works well." type="password" autoComplete="new-password" />
        <Submit>Create account</Submit>
      </ActionForm>
      <p className="mt-6">Already joined? <Link href="/login" className="link">Log in</Link></p>
    </AuthShell>
  );
}
