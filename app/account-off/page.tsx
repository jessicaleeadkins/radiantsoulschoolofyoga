import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { card, secondaryButton } from "@/components/ui";

/** Where a turned-off account lands. Their work is kept; an admin can turn the account back on. */
export default async function AccountOffPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (!profile.disabled_at) redirect("/app");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-12">
      <h1 className="text-2xl font-medium text-brand">Your account is turned off</h1>
      <p className={card}>
        You can&rsquo;t open the school&rsquo;s classes or training right now. Your work is kept safe. If you think this is a mistake, please
        contact the school.
      </p>
      <form action="/auth/signout" method="post">
        <button type="submit" className={secondaryButton}>
          Sign out
        </button>
      </form>
    </main>
  );
}
