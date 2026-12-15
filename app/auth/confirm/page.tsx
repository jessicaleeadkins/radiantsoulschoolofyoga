"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createBrowserClient } from "@/lib/supabase/browser";
import { Wordmark } from "@/components/Wordmark";
import { mainButton, page } from "@/components/ui";

/** Finishes signing in from an emailed link whose session arrives after the "#". */
export default function ConfirmSignIn() {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (!access_token || !refresh_token) {
      setFailed(true);
      return;
    }
    createBrowserClient()
      .auth.setSession({ access_token, refresh_token })
      .then(({ error }) => {
        if (error) setFailed(true);
        // Leave the tokens out of the address bar and history.
        else window.location.replace("/app");
      });
  }, []);

  return (
    <main className={`${page} flex flex-col items-start gap-6`}>
      <Wordmark size="lg" />
      {failed ? (
        <>
          <p role="alert" className="text-lg">
            That link didn&rsquo;t work or has expired. Please ask for a new one.
          </p>
          <Link href="/login" className={mainButton}>
            Get a new link
          </Link>
        </>
      ) : (
        <p role="status" className="text-lg">
          Signing you in…
        </p>
      )}
    </main>
  );
}
