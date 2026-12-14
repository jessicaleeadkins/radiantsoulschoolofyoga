import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { LoginForm } from "@/app/login/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getProfile()) redirect("/app");
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5">
      <h1 className="text-3xl font-semibold text-brand">Log in</h1>
      <p>We&rsquo;ll email you a link. No password needed.</p>
      <LoginForm linkError={error === "link"} />
    </main>
  );
}
