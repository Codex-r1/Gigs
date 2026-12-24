import { Menu } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { logoutAction } from "@/app/actions";
import type { Viewer } from "@/lib/services/auth";

function links(viewer: Viewer | null) {
  const out = [{ href: "/jobs", label: "Find work" }, { href: "/workers", label: "Find workers" }];
  if (viewer?.role === "employer") out.push({ href: "/jobs/new", label: "Post a job" });
  if (viewer?.role === "admin") out.push({ href: "/admin", label: "Admin" });
  else if (viewer) out.push({ href: "/dashboard", label: "Dashboard" });
  if (viewer) out.push({ href: "/settings", label: "Settings" });
  return out;
}

const Logout = ({ className }: { className: string }) => <form action={logoutAction}><button className={className}>Log out</button></form>;

export function Header({ viewer }: { viewer: Viewer | null }) {
  const nav = links(viewer);
  return (
    <header className="bg-paper">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-lime focus:p-3">Skip to content</a>
      {viewer?.kind === "demo" && (
        <p className="bg-lime px-5 py-2 text-center text-sm font-semibold">You are trying Jijenge as {viewer.role === "worker" ? "a worker" : "an employer"}. Nobody else sees what you do, and this account disappears after a day.</p>
      )}
      <div className="wrap flex min-h-18 items-center justify-between gap-6">
        <Link href="/" aria-label="Jijenge home"><Image src="/img/logo.png" alt="Jijenge" width={338} height={102} priority className="h-9 w-auto" /></Link>
        <nav aria-label="Main" className="hidden items-center gap-7 font-semibold md:flex">
          {nav.map((l) => <Link key={l.href} href={l.href} className="decoration-lime decoration-4 underline-offset-8 hover:underline">{l.label}</Link>)}
          {viewer ? <Logout className="btn btn-line" /> : <>
            <Link href="/login" className="decoration-lime decoration-4 underline-offset-8 hover:underline">Log in</Link>
            <Link href="/register" className="btn">Join Jijenge</Link>
          </>}
        </nav>
        {/* Keyed so the menu closes when the signed-in person changes. */}
        <details key={viewer?.id ?? "guest"} className="relative md:hidden">
          <summary className="flex min-h-11 items-center gap-2 font-semibold"><Menu aria-hidden size={22} /> Menu</summary>
          <nav aria-label="Main" className="absolute right-0 z-40 mt-2 grid w-60 gap-1 rounded-xl bg-paper p-3 font-semibold shadow-xl ring-1 ring-ink">
            {nav.map((l) => <a key={l.href} href={l.href} className="rounded-lg px-3 py-2.5 hover:bg-ground">{l.label}</a>)}
            {viewer ? <Logout className="btn btn-line mt-2 w-full" /> : <>
              <a href="/login" className="rounded-lg px-3 py-2.5 hover:bg-ground">Log in</a>
              <a href="/register" className="btn mt-2">Join Jijenge</a>
            </>}
          </nav>
        </details>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="on-dark bg-deep text-paper">
      <div className="wrap flex flex-col justify-between gap-8 py-12 sm:flex-row sm:items-end">
        <div>
          <Image src="/img/logo.png" alt="" width={338} height={102} className="h-10 w-auto brightness-0 invert" />
          <p className="mt-3 max-w-sm">Jijenge is Swahili for &ldquo;build yourself&rdquo;. A place to find informal work in Nairobi and get known for doing it well.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-3 font-semibold">
          {[["/jobs", "Find work"], ["/workers", "Find workers"], ["/about", "About"], ["/help", "Help"]].map(([href, label]) =>
            <Link key={href} href={href} className="underline-offset-4 hover:underline">{label}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
