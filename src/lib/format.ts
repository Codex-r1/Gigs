export const kes = (n: number) => `KES ${n.toLocaleString("en-KE")}`;
export const pay = (n: number, unit: string) => `${kes(n)} ${unit === "job" ? "for the job" : `per ${unit}`}`;
export function ago(date: Date) {
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (days < 1) return "today";
  if (days < 14) return days === 1 ? "yesterday" : `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return date.toLocaleDateString("en-KE", { month: "short", year: "numeric" });
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
