import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-8 px-6 text-center">
      <h1 className="text-3xl font-semibold text-brand-dark">Radiant Soul School of Yoga</h1>
      <p>Your training, your hours and your community in one place.</p>
      <Link href="/login" className="btn-primary">
        Log in
      </Link>
    </main>
  );
}
