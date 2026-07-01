"use client";

import { Building2, Shield, SlidersHorizontal, User2, Users } from "lucide-react";
import { usePathname } from "next/navigation";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { safePathname } from "@/lib/nextNavigation";
import { useAuth } from "@/contexts/AuthContext";

const SETTINGS_TABS = [
  {
    value: "company",
    label: "Company",
    description: "Manage branding and operational defaults.",
    href: "/admin/settings/company",
    icon: Building2,
    adminOnly: true,
  },
  {
    value: "profile",
    label: "My Profile",
    description: "Update your personal information.",
    href: "/admin/settings/my-profile",
    icon: User2,
    adminOnly: false,
  },
  {
    value: "users",
    label: "Users",
    description: "Create and manage your team.",
    href: "/admin/settings/users",
    icon: Users,
    adminOnly: true,
  },
  {
    value: "roles",
    label: "Roles",
    description: "Manage roles and permissions.",
    href: "/admin/settings/roles",
    icon: Shield,
    adminOnly: true,
  },
  {
    value: "preference",
    label: "Preference",
    description: "Configure notifications and defaults.",
    href: "/admin/settings/preference",
    icon: SlidersHorizontal,
    adminOnly: false,
  },
];

export default function SettingsShell({ children }: { children: React.ReactNode }) {
  const pathname = safePathname(usePathname());
  const { user } = useAuth();
  const isAdmin =
    user?.role?.toLowerCase() === "admin" || user?.roleName?.toLowerCase() === "admin";
  const visibleTabs = isAdmin ? SETTINGS_TABS : SETTINGS_TABS.filter(tab => !tab.adminOnly);

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-[260px,1fr]">
        <aside className="setting-left-content">
          <div className="mobile-tab">
            {visibleTabs.map(tab => {
              const Icon = tab.icon;
              const isActive = pathname.startsWith(tab.href);
              return (
                <Link
                  key={tab.value}
                  href={tab.href}
                  className={cn(
                    "flex w-full flex-col first:rounded-tl-[8px] last:rounded-bl-[8px] px-4 py-3 text-left transition border-l first:border-t  border-[#ECF1FA] border-b",
                    isActive ? "bg-primary text-white border-primary active-tab" : "text-[#100E42]"
                  )}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </div>
                  <p className={cn("text-xs mt-1", isActive ? "text-white" : "text-slate-500")}>
                    {tab.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </aside>
        <section className="setting-main-content">
          <div className="setting-content-section ">{children}</div>
        </section>
      </div>
    </div>
  );
}
