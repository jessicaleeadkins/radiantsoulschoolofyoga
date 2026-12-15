import { redirect } from "next/navigation";

// Logging now lives on My Hours, right under your progress.
export default function LogPracticePage() {
  redirect("/app/hours");
}
