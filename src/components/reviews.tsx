import { ago } from "@/lib/format";

type Review = { id: string; score: number; recommended: boolean; feedback: string; jobTitle: string; employerName: string; createdAt: Date };
export const Reviews = ({ reviews }: { reviews: Review[] }) => (
  <ul className="border-t border-line">
    {reviews.map((r) => (
      <li key={r.id} className="grid gap-x-6 gap-y-2 border-b border-line py-5 sm:grid-cols-[3.5rem_1fr]">
        <p className="sign text-4xl"><span aria-hidden>{r.score}</span><span className="sr-only">{r.score} out of 5</span></p>
        <div><p className="text-lg">{r.feedback}</p><p className="mt-1.5 text-sm text-moss">{r.employerName}, for &ldquo;{r.jobTitle}&rdquo;, {ago(r.createdAt)}. {r.recommended ? "Would hire again." : "Would not hire again."}</p></div>
      </li>
    ))}
  </ul>
);
