import Link from "next/link";

export const metadata = { title: "About" };
export default function About() {
  return (
    <div className="wrap py-10 sm:py-16">
      <h1 className="sign max-w-4xl text-5xl sm:text-7xl">Good workers deserve a record they can show.</h1>
      <div className="mt-8 grid max-w-prose gap-5 text-lg leading-relaxed">
        <p>Most informal work in Nairobi is found by word of mouth. That works until you move, or the person who recommends you does. The mason who has built forty walls starts again with every new client.</p>
        <p>Jijenge keeps the word of mouth and writes it down. You find a job, do it, and the person who hired you stamps your card. The card stays with you, even if they later leave.</p>
        <p>Jijenge connects people. It doesn&rsquo;t handle payment, so agree on the price and how you will be paid before you start.</p>
      </div>
      <div className="mt-9 flex flex-wrap gap-3"><Link href="/jobs" className="btn">Find work</Link><Link href="/workers" className="btn btn-line">Find workers</Link></div>
    </div>
  );
}
