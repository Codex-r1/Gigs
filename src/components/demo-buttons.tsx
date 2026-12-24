import { demoAction } from "@/app/actions";
import { ActionForm, Submit } from "./form";

export function DemoButtons() {
  return (
    <div className="flex flex-wrap gap-3">
      {(["worker", "employer"] as const).map((role, i) => (
        <ActionForm key={role} action={demoAction}>
          <input type="hidden" name="role" value={role} />
          <Submit className={i ? "btn btn-line" : "btn btn-lime"}>Try as {role === "worker" ? "a worker" : "an employer"}</Submit>
        </ActionForm>
      ))}
    </div>
  );
}
