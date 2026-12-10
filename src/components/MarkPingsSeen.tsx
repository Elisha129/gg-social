"use client";

import { useEffect } from "react";
import { markPingsSeen } from "@/app/account/actions";

/** Opening Pings marks everything as seen, so the count in the header resets. */
export function MarkPingsSeen() {
  useEffect(() => {
    void markPingsSeen();
  }, []);
  return null;
}
