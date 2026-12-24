import Link from "next/link";
export default function NotFound() {
  return <div className="wrap py-24"><h1 className="title">That page isn&rsquo;t here</h1><p className="mt-4 mb-7 text-lg">It may have been removed, or you may need to log in to a different account.</p><Link href="/jobs" className="btn">See open jobs</Link></div>;
}
