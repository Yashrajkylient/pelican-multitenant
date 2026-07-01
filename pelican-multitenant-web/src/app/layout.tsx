import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/contexts/AuthContext";
import { TenantProvider } from "@/contexts/TenantContext";
import { Outfit } from "next/font/google";
import { ReactNode } from "react";
import "./globals.css";
import MultiTabLogoutSyncClient from "@/components/MultiTabLogoutSyncClient";
import { PushNotificationsInitializer } from "@/components/PushNotificationsInitializer";
import { PermissionsSyncClient } from "@/components/PermissionsSyncClient";
import SessionWrapper from "./SessionWrapper";
import { Metadata } from "next";

// Required for nonce-based CSP: pages must be dynamically rendered so Next.js can
// attach the per-request nonce to inline scripts.
export const dynamic = "force-dynamic";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
});

export const metadata: Metadata = {
  title: "Pelican",
  description: "Pelican web application",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={outfit.variable}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="font-sans" cz-shortcut-listen="true" suppressHydrationWarning>
        <SessionWrapper>
          <AuthProvider>
            <TenantProvider>
              <MultiTabLogoutSyncClient />
              <PushNotificationsInitializer />
              <PermissionsSyncClient />
              {children}
              <Toaster />
            </TenantProvider>
          </AuthProvider>
        </SessionWrapper>
      </body>
    </html>
  );
}
