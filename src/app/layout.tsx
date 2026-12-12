import type { Metadata } from "next";
import { JetBrains_Mono, Pixelify_Sans, Rubik, Saira } from "next/font/google";
import { AccountGate } from "@/components/AccountGate";
import { Header } from "@/components/Header";
import { PointerFx } from "@/components/PointerFx";
import { SetupNotice } from "@/components/SetupNotice";
import { Toaster } from "@/components/ux/Toaster";
import { ScrollMemory } from "@/components/ux/ScrollMemory";
import { PullToRefresh } from "@/components/ux/PullToRefresh";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import "./globals.css";

const saira = Saira({ variable: "--font-saira", subsets: ["latin"], axes: ["wdth"] });
const rubik = Rubik({ variable: "--font-rubik", subsets: ["hebrew", "latin"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });
const pixelify = Pixelify_Sans({ variable: "--font-pixelify", subsets: ["latin"] });

export const viewport = { viewportFit: "cover", themeColor: "#08070f" };

export const metadata: Metadata = {
  title: { default: "GG · Every game. One rank.", template: "%s · GG" },
  description: "The social network for players. Every game. One rank.",
  applicationName: "GG",
  // Installed on iOS: full screen, dark status bar over the Void background.
  appleWebApp: { capable: true, title: "GG", statusBarStyle: "black-translucent" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      dir="ltr"
      className={`${saira.variable} ${rubik.variable} ${jetbrains.variable} ${pixelify.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {isSupabaseConfigured ? (
          <>
            <PointerFx />
            <div aria-hidden className="scan-light" />
            {/* data-chrome: hidden during full-screen moments (see HideChrome). display: contents keeps the sticky header working. */}
            <div data-chrome className="contents">
              <Header />
            </div>
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-[calc(10rem+env(safe-area-inset-bottom))] sm:pt-8">
              <AccountGate>{children}</AccountGate>
            </main>
            <Toaster />
            <ScrollMemory />
            <PullToRefresh />
          </>
        ) : (
          <SetupNotice />
        )}
      </body>
    </html>
  );
}
