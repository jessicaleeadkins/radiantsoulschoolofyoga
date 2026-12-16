"use client";

import { mainButton } from "@/components/ui";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={`${mainButton} print:hidden`}>
      Print or save as PDF
    </button>
  );
}
