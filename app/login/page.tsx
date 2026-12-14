import LoginForm from "./LoginForm";
import { sendSignInLink } from "./actions";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6">
      <h1 className="text-3xl font-semibold text-brand-dark">Log in</h1>
      <p>We&apos;ll email you a link. No password needed.</p>
      <LoginForm action={sendSignInLink} />
    </main>
  );
}
