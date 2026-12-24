import Image from "next/image";
import Link from "next/link";
import { DemoButtons } from "@/components/demo-buttons";
import { JobRow } from "@/components/job-row";
import { WorkCard } from "@/components/worker";
import { listJobs } from "@/lib/services/jobs";
import { listWorkers } from "@/lib/services/workers";
import { getViewer } from "@/lib/session";

export default async function Home() {
  const viewer = await getViewer();
  const [{ rows, total }, workers] = await Promise.all([listJobs(viewer, {}, 5), listWorkers()]);
  const cards = [workers.find((w) => w.portrait === "scarf"), workers.find((w) => w.portrait === "hardhat"), workers.find((w) => w.portrait === "moustache")].filter((w) => w !== undefined);

  return (
    <>
      <section className="on-dark overflow-hidden bg-olive text-paper">
        <div className="wrap grid items-center gap-10 lg:h-[41rem] lg:grid-cols-[1.05fr_1fr]">
          <div className="py-14 lg:py-0">
            <h1 className="sign text-6xl sm:text-7xl lg:text-[5.6rem]">Find work nearby. Get known for doing it well.</h1>
            <p className="mt-6 max-w-md text-lg">Every job you finish adds a stamp to your work card, so the next person knows they can hire you.</p>
            <form action="/jobs" className="mt-8 grid max-w-xl gap-2 rounded-xl bg-paper p-2 text-ink sm:grid-cols-[1fr_1fr_auto]">
              <input name="q" aria-label="Kind of work" placeholder="Cleaning, plumbing..." className="input border-transparent" />
              <input name="area" aria-label="Area" placeholder="Area, like Kilimani" className="input border-transparent" />
              <button className="btn btn-lime hover:bg-ink hover:text-paper">Find work</button>
            </form>
          </div>
          <div className="relative -mt-4 h-[29rem] lg:mt-0 lg:h-full">
            {cards.map((w, i) => (
              <div key={w.id} style={{ animationDelay: `${i * 110}ms` }} className={`deal absolute w-68 ${[
                "left-0 top-0 max-sm:hidden sm:-rotate-9 lg:-left-6 lg:-top-24", "z-10 left-1/2 top-0 -translate-x-1/2 rotate-3 sm:left-40 sm:translate-x-0 lg:left-44 lg:top-24",
                "left-96 top-24 -rotate-5 max-sm:hidden lg:-left-2 lg:top-90 lg:rotate-7"][i]}`}>
                <WorkCard worker={w} className={i === 1 ? "shadow-2xl" : ""} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap grid gap-10 py-20 lg:grid-cols-[1fr_2fr]">
        <div>
          <h2 className="title">Latest work</h2>
          <p className="mt-4 max-w-xs">Pay is on every listing. Applying is free.</p>
          <Link href="/jobs" className="btn mt-6">See all {total} jobs</Link>
        </div>
        <ul className="border-t border-line">{rows.map((j) => <JobRow key={j.id} job={j} />)}</ul>
      </section>

      <section className="bg-paper py-20">
        <div className="wrap">
          <h2 className="title max-w-2xl">From first message to a stamp on your card</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {[["Apply with a few words", "Tell the employer why you suit the job. They also see your skills and your record."],
              ["Get hired, then get in touch", "Phone numbers and emails are shared only once an employer hires you. Agree on the details directly."],
              ["Finish and get stamped", "The employer rates the work. Only someone who hired you can, and only once per job."]].map(([t, d], i) => (
              <li key={t} className="border-t-4 border-ink pt-5"><span className="sign text-5xl text-olive">{i + 1}</span><h3 className="heading mt-3">{t}</h3><p className="mt-2 max-w-sm">{d}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <section className="on-dark relative isolate bg-deep text-paper">
        <Image src="/img/welder.webp" alt="A welder in a blue helmet cutting steel bars, sparks across the ground" fill sizes="100vw" className="-z-20 object-cover object-[30%_40%]" />
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-deep via-deep/85 to-deep/10 md:bg-linear-to-l md:via-deep/80 md:via-45% md:to-transparent" />
        <div className="wrap flex min-h-[34rem] items-end pt-60 pb-14 md:items-center md:justify-end md:py-20">
          <div className="max-w-md">
            <h2 className="title">Need a pair of hands?</h2>
            <p className="mt-4 text-lg">Post the job with the pay. See who applied, which of your skills they match, and what their last employers said.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={viewer?.role === "employer" ? "/jobs/new" : "/register?as=employer"} className="btn btn-lime">Post a job</Link>
              <Link href="/workers" className="btn btn-line">Browse workers</Link>
            </div>
          </div>
        </div>
      </section>

      {!viewer && (
        <section className="on-dark bg-olive text-paper">
          <div className="wrap flex flex-col items-start justify-between gap-6 py-14 md:flex-row md:items-center">
            <div><h2 className="heading text-3xl">Look around without signing up</h2><p className="mt-2 max-w-lg">You get a private demo account with jobs, applicants and reviews already in it.</p></div>
            <DemoButtons />
          </div>
        </section>
      )}
    </>
  );
}
