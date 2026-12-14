import Link from "next/link";
import { mainButton } from "@/components/ui";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-center justify-center gap-8 px-5 text-center">
      <h1 className="text-3xl font-semibold text-plum">Radiant Soul School of Yoga</h1>
      <p>Your training, your hours and your community in one place.</p>
      <Link href="/login" className={mainButton}>
        Log in
      </Link>
    </main>
  );
}
