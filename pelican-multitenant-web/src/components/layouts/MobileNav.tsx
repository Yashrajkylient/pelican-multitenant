"use client";

import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  FileText,
  Headset,
  LayoutDashboard,
  Menu,
  Settings,
  Shield,
  Users,
  Users2,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { usePathname, useRouter } from "next/navigation";

import Image from "next/image";
import { cn } from "@/lib/utils";
import { safePathname } from "@/lib/nextNavigation";
import { useState } from "react";

export default function MobileNav() {
  const pathname = safePathname(usePathname());
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const menuItems = [
    { href: "/admin/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    { href: "/admin/diary", icon: BookOpen, label: "Diary" },
    { href: "/admin/leads", icon: Users, label: "Leads" },
    { href: "/admin/customers", icon: Users, label: "Customers" },
    { href: "/admin/project", icon: Briefcase, label: "Projects" },
    { href: "/admin/site-visits", icon: Calendar, label: "Visits" },
    { href: "/admin/tasks", icon: Briefcase, label: "Tasks" },
    { href: "/admin/quotes", icon: FileText, label: "Quotes" },
    { href: "/admin/invoices", icon: FileText, label: "Invoices" },
    { href: "/admin/internal-tasks", icon: Shield, label: "Internal Tasks" },
    { href: "/admin/materials", icon: Briefcase, label: "Materials" },
    { href: "/admin/reports", icon: BarChart3, label: "Reports" },
    { href: "/admin/team", icon: Users2, label: "Team" },
    { href: "/admin/notifications", icon: Bell, label: "Notifications" },
    { href: "/admin/help", icon: Headset, label: "Support" },
    { href: "/admin/settings", icon: Settings, label: "Settings" },
  ];

  const handleNavigation = (href: string) => {
    router.push(href);
    setOpen(false);
  };

  return (
    <div className="md:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        {/* Hamburger Button */}
        <SheetTrigger asChild>
          <button className="fixed top-4 left-4 z-50 p-2 rounded-lg bg-white">
            <Menu className="h-4 w-4" />
          </button>
        </SheetTrigger>

        {/* Side Menu */}
        <SheetContent
          side="left"
          className="
    w-72
    p-0
    bg-white
    h-full
    flex flex-col
    shadow-[4px_0_12px_rgba(0,0,0,0.25)]
    border-none
    text-[#49454F]
  "
        >
          {/* HEADER (Fixed) */}
          <SheetHeader className="p-4 border-b bg-[#100E42] shrink-0">
            <SheetTitle className="sr-only">Main navigation</SheetTitle>
            <div className="flex items-center gap-3">
              <Image src="/Logo/m_logo.png" alt="Company Logo" width={84} height={34} priority />
            </div>
          </SheetHeader>

          {/* SCROLLABLE MENU */}
          <div className="flex-1 overflow-y-auto px-2 py-2 pb-10">
            {menuItems.map(item => {
              const isActive = pathname.startsWith(item.href);

              return (
                <button
                  key={item.href}
                  onClick={() => handleNavigation(item.href)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-lg text-left w-full",
                    isActive ? "text-orange-600" : "text-[#49454F] hover:bg-slate-100"
                  )}
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  <span className="text-sm font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
