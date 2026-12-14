// Text wordmark in the school's style: "radiant soul" bold over "school of yoga" light.
export function Wordmark({ size = "md" }: { size?: "md" | "lg" }) {
  const top = size === "lg" ? "text-5xl" : "text-xl";
  const bottom = size === "lg" ? "text-3xl" : "text-sm";
  return (
    <span className="inline-flex flex-col items-start leading-none">
      <span className="sr-only">Radiant Soul School of Yoga</span>
      <span aria-hidden="true" className={`${top} font-semibold tracking-tight text-brand`}>
        radiant soul
      </span>
      <span aria-hidden="true" className={`${bottom} font-light text-brand`}>
        school of yoga
      </span>
    </span>
  );
}
