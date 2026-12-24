"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="wrap py-24"><h1 className="title">This page didn&rsquo;t load</h1><p className="mt-4 mb-7 text-lg">The problem is on our side. Try again in a moment.</p><button className="btn" onClick={reset}>Try again</button></div>;
}
