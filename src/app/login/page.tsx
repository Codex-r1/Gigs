import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, Field, Submit } from "@/components/form";
import { safeNext } from "@/lib/safe-next";
import { getViewer } from "@/lib/session";

export const metadata = { title: "Log in" };
export default async function Login({ searchParams }: PageProps<"/login">) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);
  return (
    <AuthShell title="Log in">
      <ActionForm action={loginAction} className="grid gap-5">
        <input type="hidden" name="next" value={next} />
        <Field name="email" label="Email" type="email" autoComplete="email" />
        <Field name="password" label="Password" type="password" autoComplete="current-password" />
        <Submit>Log in</Submit>
      </ActionForm>
      <p className="mt-6">New here? <Link href="/register" className="link">Join Jijenge</Link></p>
    </AuthShell>
  );
}
