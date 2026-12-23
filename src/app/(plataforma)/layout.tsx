import { Suspense, type ReactNode } from "react";
import { PlatformProvider } from "@/components/platform-provider";
import { Shell, ShellFallback } from "@/components/shell/shell";

export default function PlatformLayout({ children }: { children: ReactNode }) {
  return (
    <PlatformProvider fallback={<ShellFallback />}>
      <Suspense fallback={<ShellFallback />}>
        <Shell>{children}</Shell>
      </Suspense>
    </PlatformProvider>
  );
}
