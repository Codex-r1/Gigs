export const metadata = { title: "Help" };
const faqs = [
  ["What does it cost?", "Nothing. Joining, applying and posting jobs are all free."],
  ["Who can see my phone number and email?", "Nobody, until a hire. When an employer hires you, the two of you see each other's details."],
  ["Who can see my work card?", "Employers whose jobs you apply to. If you turn on “Show my card in Find workers” in Settings, anyone can see your first name, area, skills and reviews."],
  ["How do I hear back?", "Your dashboard shows each application as waiting, hired or not chosen. If an employer says no, they tell you why."],
  ["How does payment work?", "You and the employer arrange it directly. Agree on the amount, how and when before you start."],
  ["Who can rate me?", "Only an employer who hired you, once per job, after the work is finished."],
  ["How do I get hired more often?", "List the skills you really have, since they are matched against each job. In your message, mention similar work and when you can start."],
  ["What is a sample listing?", "An invented job that shows how Jijenge works. It is always labelled and can't be applied to, except from a demo account."],
];
export default function Help() {
  return (
    <div className="wrap max-w-3xl! py-10 sm:py-14">
      <h1 className="title">Help</h1>
      <div className="mt-7 border-t border-line">{faqs.map(([q, a]) => (
        <details key={q} className="group border-b border-line"><summary className="flex justify-between gap-4 py-4 text-lg font-bold">{q}<span aria-hidden className="text-2xl leading-none transition-transform group-open:rotate-45">+</span></summary><p className="max-w-prose pb-5">{a}</p></details>
      ))}</div>
    </div>
  );
}
