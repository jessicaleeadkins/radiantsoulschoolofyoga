import { isGraduate } from "@/lib/levels";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { pageTitle } from "@/components/ui";

export const metadata = { title: "Your certificate" };

/** Where a graduate's certificate of completion will be, once the school adds it. */
export default async function CertificatePage() {
  const me = await requireProfile();
  return (
    <div className="flex flex-col gap-4">
      <Link href="/app/settings#certificate" className="self-start text-sm text-brand underline underline-offset-4">
        ← Settings
      </Link>
      <h1 className={pageTitle}>Your certificate</h1>
      <p>
        {isGraduate(me)
          ? "Your certificate of completion will be here once the school adds it. We'll let you know when it's ready."
          : "Your certificate of completion will be here once you graduate from your teacher training."}
      </p>
    </div>
  );
}
