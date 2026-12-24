"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { safeNext } from "@/lib/safe-next";
import * as admin from "@/lib/services/admin";
import * as applications from "@/lib/services/applications";
import * as auth from "@/lib/services/auth";
import { startDemo } from "@/lib/services/demo";
import * as jobs from "@/lib/services/jobs";
import * as workers from "@/lib/services/workers";
import { clientIp, requireViewer, signIn, signOut } from "@/lib/session";
import * as v from "@/lib/validation";

export type FormState = { error?: string; ok?: string; fields?: Record<string, string[] | undefined> };

/** Every action goes through here: known problems are explained, unknown ones are logged and never leaked. */
async function run(work: () => Promise<string | void>): Promise<FormState> {
  try {
    const ok = await work();
    revalidatePath("/", "layout");
    return { ok: ok ?? undefined };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof z.ZodError) {
      const fields = z.flattenError(e).fieldErrors as FormState["fields"];
      return { fields, error: "Check the highlighted answers." };
    }
    if (e instanceof AppError) return { error: e.message };
    console.error(e);
    return { error: "Something went wrong on our side. Try again in a moment." };
  }
}
const data = (form: FormData) => Object.fromEntries(form);
const idFrom = (form: FormData) => {
  const id = v.uuid.safeParse(form.get("id"));
  if (!id.success) throw new AppError("That link is out of date. Reload the page.");
  return id.data;
};

export async function registerAction(_: FormState, form: FormData) {
  return run(async () => {
    const input = v.registerSchema.parse(data(form));
    await auth.rateLimit(`register:${await clientIp()}`, 10, 60);
    const user = await auth.register(input);
    await signIn(user.id);
    redirect("/settings?welcome=1");
  });
}
export async function loginAction(_: FormState, form: FormData) {
  return run(async () => {
    const input = v.loginSchema.parse(data(form));
    await auth.rateLimit(`login:${await clientIp()}`, 30, 15);
    await auth.rateLimit(`login:${input.email}`, 10, 15);
    const user = await auth.login(input);
    await signIn(user.id);
    redirect(safeNext(form.get("next")));
  });
}
export async function demoAction(_: FormState, form: FormData) {
  return run(async () => {
    const role = z.enum(["worker", "employer"]).parse(form.get("role"));
    await auth.rateLimit(`demo:${await clientIp()}`, 20, 60);
    const user = await startDemo(role);
    await signIn(user.id, true);
    redirect("/dashboard");
  });
}
export async function logoutAction() {
  await signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function saveJobAction(_: FormState, form: FormData) {
  return run(async () => {
    const viewer = await requireViewer();
    const input = v.jobSchema.parse(data(form));
    if (form.get("id")) {
      const id = idFrom(form);
      await jobs.updateJob(viewer, id, input);
      redirect(`/dashboard/jobs/${id}`);
    }
    await auth.rateLimit(`post:${viewer.id}`, 20, 24 * 60);
    const job = await jobs.createJob(viewer, input);
    redirect(`/jobs/${job.id}`);
  });
}
export async function jobStatusAction(_: FormState, form: FormData) {
  return run(async () => {
    const status = z.enum(["open", "closed"]).parse(form.get("status"));
    await jobs.setJobStatus(await requireViewer(), idFrom(form), status);
  });
}
export async function deleteJobAction(_: FormState, form: FormData) {
  return run(async () => {
    await jobs.deleteJob(await requireViewer(), idFrom(form));
    redirect("/dashboard");
  });
}
export async function bookmarkAction(_: FormState, form: FormData) {
  return run(async () => { await jobs.setBookmark(await requireViewer(), idFrom(form), form.get("saved") === "yes"); });
}

export async function applyAction(_: FormState, form: FormData) {
  return run(async () => {
    const viewer = await requireViewer();
    const { message } = v.applySchema.parse(data(form));
    await auth.rateLimit(`apply:${viewer.id}`, 40, 24 * 60);
    await applications.apply(viewer, idFrom(form), message);
  });
}
export async function withdrawAction(_: FormState, form: FormData) {
  return run(async () => { await applications.withdraw(await requireViewer(), idFrom(form)); });
}
export async function hireAction(_: FormState, form: FormData) {
  return run(async () => { await applications.decide(await requireViewer(), idFrom(form), "accepted"); });
}
export async function rejectAction(_: FormState, form: FormData) {
  return run(async () => {
    const viewer = await requireViewer();
    const { reviewNote } = v.rejectSchema.parse(data(form));
    await applications.decide(viewer, idFrom(form), "rejected", reviewNote);
  });
}
export async function rateAction(_: FormState, form: FormData) {
  return run(async () => {
    const viewer = await requireViewer();
    await applications.completeAndRate(viewer, idFrom(form), v.ratingSchema.parse(data(form)));
  });
}

export async function profileAction(_: FormState, form: FormData) {
  return run(async () => {
    const viewer = await requireViewer();
    if (viewer.role === "employer") await workers.updateEmployerProfile(viewer, v.employerProfileSchema.parse(data(form)));
    else await workers.updateWorkerProfile(viewer, v.workerProfileSchema.parse(data(form)));
    return "Profile saved.";
  });
}
export async function passwordAction(_: FormState, form: FormData) {
  return run(async () => {
    const viewer = await requireViewer();
    const input = v.passwordSchema.parse(data(form));
    await auth.rateLimit(`password:${viewer.id}`, 10, 60);
    await auth.changePassword(viewer, input);
    await signIn(viewer.id);
    return "Password changed. Other devices have been logged out.";
  });
}
export async function deleteAccountAction(_: FormState, form: FormData) {
  return run(async () => {
    const viewer = await requireViewer();
    await auth.rateLimit(`password:${viewer.id}`, 10, 60);
    await auth.deleteAccount(viewer, String(form.get("password") ?? "").slice(0, 200));
    await signOut();
    redirect("/");
  });
}

export async function suspendAction(_: FormState, form: FormData) {
  return run(async () => { await admin.setSuspended(await requireViewer(), idFrom(form), form.get("suspended") === "yes"); });
}
export async function removeUserAction(_: FormState, form: FormData) {
  return run(async () => { await admin.removeUser(await requireViewer(), idFrom(form)); });
}
export async function removeJobAction(_: FormState, form: FormData) {
  return run(async () => { await admin.removeJob(await requireViewer(), idFrom(form)); });
}
