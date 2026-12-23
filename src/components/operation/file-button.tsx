"use client";

import { Upload } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cx } from "@/lib/format";
import { FILE_TYPES } from "@/lib/services/platform";

export function FileButton({ label, describedAs, onFile }: { label: string; describedAs: string; onFile(file: File): void }) {
  return (
    <label className={buttonClass({ variant: "outline", size: "sm" }, cx("cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand"))}>
      <Upload aria-hidden />
      {label}
      <input
        type="file"
        className="sr-only"
        accept={FILE_TYPES.join(",")}
        aria-label={`${label}: ${describedAs}`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </label>
  );
}
