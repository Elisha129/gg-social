"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { isSetupOpenPath } from "@/lib/setup";

/**
 * Client half of the setup gate. The root layout (AccountGate) redirects on a full page load, but
 * layouts do not re-render on client navigation, so this catches in-app links for a new player.
 */
export function SetupGuard() {
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (!isSetupOpenPath(path)) router.replace(`/setup?next=${encodeURIComponent(path)}`);
  }, [path, router]);
  return null;
}
