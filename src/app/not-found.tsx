import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-4 py-16 text-center">
      <p className="font-pixel text-5xl text-cyan">404</p>
      <h1 className="font-display text-2xl font-black italic">Nothing in this lobby.</h1>
      <Link href="/feed" className="btn-ghost">
        Back to feed
      </Link>
    </div>
  );
}
