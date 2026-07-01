"use client";

import { ReactNode, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

import FloatingLayout from "./FloatingLayout";
import FullScreenLoader from "../ui/FullScreenLoader";
import MobileNav from "./MobileNav";
import TopNav from "./TopNav";
import { useAuth } from "@/contexts/AuthContext";

interface MainLayoutProps {
  children: ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const { isAuthenticated, loading, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isGeneralRoute = (pathname ?? "").startsWith("/general/");

  // Redirect after auth loading is finished
  useEffect(() => {
    if (!loading && !isAuthenticated && !isGeneralRoute && !user) {
      router.push("/login");
    }
  }, [loading, isAuthenticated, isGeneralRoute, router, user]);

  // Show loader while loading or during redirect
  const showLoader = loading || (!isAuthenticated && !isGeneralRoute);

  // Public routes
  if (isGeneralRoute) {
    return <div className="min-h-screen bg-background">{children}</div>;
  }

  return (
    <>
      {/* Desktop layout */}
      <div className="hidden md:block bg-purple-light">
        <FloatingLayout>
          {showLoader ? <FullScreenLoader isLoading={true} /> : children}
        </FloatingLayout>
      </div>

      {/* Mobile layout */}
      <div className="block md:hidden">
        <div className="flex h-screen bg-background">
          <div className="flex flex-col flex-1 ">
            <TopNav />
            <main
              className="mobile-padd-6rem flex-1 p-4 bg-white sm:bg-[hsl(0,0%,97%)]"
              style={{ backgroundColor: "" }}
            >
              {showLoader ? <FullScreenLoader isLoading={true} /> : children}
            </main>
            <MobileNav />
          </div>
        </div>
      </div>
    </>
  );
}
