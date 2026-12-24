"use client";

import { createContext, startTransition, useActionState, useContext, useId, type ComponentProps, type ReactNode } from "react";
import type { FormState } from "@/app/actions";

const Ctx = createContext<{ state: FormState; pending: boolean }>({ state: {}, pending: false });

export function ActionForm({ action, children, className, confirm }: {
  action: (state: FormState, form: FormData) => Promise<FormState>; children: ReactNode; className?: string; confirm?: string;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  return (
    <form action={dispatch} className={className} noValidate onSubmit={(e) => {
      // Dispatching by hand keeps what people typed when something needs fixing.
      e.preventDefault();
      if (confirm && !window.confirm(confirm)) return;
      const form = new FormData(e.currentTarget);
      startTransition(() => dispatch(form));
    }}>
      <Ctx value={{ state, pending }}>
        {children}
        <div aria-live="polite" className="empty:hidden">
          {state.error && <p className="mt-3 rounded-lg bg-clay px-4 py-2.5 font-medium text-paper">{state.error}</p>}
          {state.ok && <p className="mt-3 rounded-lg bg-lime px-4 py-2.5 font-medium text-ink">{state.ok}</p>}
        </div>
      </Ctx>
    </form>
  );
}

export function Submit({ children, className = "btn", ...rest }: ComponentProps<"button">) {
  const { pending } = useContext(Ctx);
  return <button {...rest} type="submit" className={className} disabled={pending} aria-busy={pending}>{children}</button>;
}

type FieldProps = { label: string; name: string; hint?: string; children?: ReactNode; rows?: number } & Omit<ComponentProps<"input">, "name" | "children">;

/** One labelled answer. Pass options as children for a select, or rows for a longer text. */
export function Field({ label, name, hint, children, rows, className = "", ...rest }: FieldProps) {
  const { state } = useContext(Ctx);
  const id = useId();
  const error = state.fields?.[name]?.[0];
  const shared = {
    id, name, className: "input mt-1.5", "aria-invalid": Boolean(error),
    "aria-describedby": [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(" ") || undefined,
  };
  return (
    <div className={className}>
      <label htmlFor={id} className="font-semibold">{label}</label>
      {hint && <p id={`${id}-h`} className="text-sm text-moss">{hint}</p>}
      {children ? <select {...shared} defaultValue={rest.defaultValue}>{children}</select>
        : rows ? <textarea {...shared} rows={rows} defaultValue={rest.defaultValue} placeholder={rest.placeholder} maxLength={rest.maxLength} />
          : <input {...rest} {...shared} />}
      {error && <p id={`${id}-e`} className="mt-1 text-sm font-medium text-clay">{error}</p>}
    </div>
  );
}

export function Choices({ legend, name, options, defaultValue, row }: {
  legend: string; name: string; options: { value: string; label: string; hint?: string }[]; defaultValue?: string; row?: boolean;
}) {
  const { state } = useContext(Ctx);
  const id = useId();
  const error = state.fields?.[name]?.[0];
  return (
    <fieldset aria-describedby={error ? `${id}-e` : undefined}>
      <legend className="mb-1.5 font-semibold">{legend}</legend>
      <div className={row ? "flex flex-wrap gap-2" : "grid gap-2 sm:grid-cols-2"}>
        {options.map((o) => (
          <div key={o.value} className="relative">
            <input id={`${id}-${o.value}`} type="radio" name={name} value={o.value} defaultChecked={o.value === defaultValue} className="stamp-in peer pointer-events-none absolute inset-0 opacity-0" />
            <label htmlFor={`${id}-${o.value}`} className="flex h-full min-h-11 min-w-11 cursor-pointer flex-col justify-center rounded-lg border border-moss bg-paper px-4 py-2 font-semibold peer-checked:border-ink peer-checked:bg-lime peer-checked:ring-1 peer-checked:ring-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
              {o.label}{o.hint && <span className="text-sm font-normal">{o.hint}</span>}
            </label>
          </div>
        ))}
      </div>
      {error && <p id={`${id}-e`} className="mt-1 text-sm font-medium text-clay">{error}</p>}
    </fieldset>
  );
}
