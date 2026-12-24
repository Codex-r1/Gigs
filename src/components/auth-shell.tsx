import Image from "next/image";
import { DemoButtons } from "./demo-buttons";

export const AuthShell = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="grid lg:min-h-[46rem] lg:grid-cols-2">
    <div className="px-5 py-12 sm:px-8 lg:px-16"><div className="mx-auto max-w-md"><h1 className="title mb-8">{title}</h1>{children}</div></div>
    <div className="on-dark relative isolate flex min-h-80 items-end bg-deep p-6 text-paper sm:p-10">
      <Image src="/img/welder.webp" alt="" fill sizes="(min-width: 64rem) 50vw, 100vw" className="-z-20 object-cover object-[28%_50%]" />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-deep via-deep/70 via-35% to-transparent to-70%" />
      <div><h2 className="heading">Just looking?</h2><p className="mt-1 mb-4">Open a private demo account. No sign-up.</p><DemoButtons /></div>
    </div>
  </div>
);
