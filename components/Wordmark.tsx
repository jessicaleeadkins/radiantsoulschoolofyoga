import Image from "next/image";

/**
 * The school's logo. "lg" is the full lockup (the round mark over "radiant soul school of yoga"), for the
 * landing and sign-in pages. "md" is the round mark beside the name, for the header.
 */
export function Wordmark({ size = "md" }: { size?: "md" | "lg" }) {
  if (size === "lg") {
    return (
      <span className="inline-flex flex-col items-center">
        <span className="sr-only">Radiant Soul School of Yoga</span>
        <Image src="/brand/logo.png" alt="" width={720} height={702} priority className="h-auto w-56 sm:w-64" />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 leading-none">
      <span className="sr-only">Radiant Soul School of Yoga</span>
      <Image src="/brand/mark.png" alt="" width={256} height={256} priority className="h-9 w-9 shrink-0" />
      <span aria-hidden="true" className="inline-flex flex-col items-start">
        <span className="text-xl font-semibold tracking-tight text-brand">radiant soul</span>
        <span className="text-sm font-light text-brand">school of yoga</span>
      </span>
    </span>
  );
}
