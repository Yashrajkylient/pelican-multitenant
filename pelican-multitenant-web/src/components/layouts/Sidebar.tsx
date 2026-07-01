"use client";

import "./style.css";

import {
  BarChart3,
  BookTemplate,
  Bot,
  Briefcase,
  Building,
  Calendar,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageSquare,
  Monitor,
  Package,
  Receipt,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  UserCog,
  UserPlus,
  Users,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";

import Image from "next/image";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useState } from "react";

export default function Sidebar() {
  const { user, logout, isSuperAdmin } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [isCollapsed, _setIsCollapsed] = useState(false);

  // Navigation items for tenant admin
  const adminNavItems = [
    { href: "/admin/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    { href: "/admin/leads", icon: UserPlus, label: "Leads" },
    { href: "/admin/customers", icon: Users, label: "Customers" },
    { href: "/admin/project", icon: Briefcase, label: "Projects" },
    { href: "/admin/users", icon: Briefcase, label: "Users" },
    { href: "/admin/project-templates", icon: BookTemplate, label: "Templates" },
    { href: "/admin/tasks", icon: ClipboardList, label: "Tasks" },
    { href: "/admin/admin-tasks", icon: ShieldCheck, label: "Admin Tasks" },
    { href: "/admin/site-visits", icon: Calendar, label: "Site Visits" },
    { href: "/admin/quotes", icon: FileText, label: "Quotes" },
    { href: "/admin/invoices", icon: Receipt, label: "Invoices" },
    { href: "/admin/materials", icon: Package, label: "Materials" },
    { href: "/admin/ai-assistant", icon: Bot, label: "Hey Trades AI" },
    { href: "/admin/internal-chat", icon: MessageSquare, label: "Internal Chat" },
    { href: "/admin/audit-logs", icon: Shield, label: "Audit Logs" },
    { href: "/admin/feedback", icon: Mail, label: "Feedback" },
    { href: "/admin/team", icon: UserCog, label: "Team" },
    { href: "/admin/reports", icon: BarChart3, label: "Reports" },
    { href: "/admin/settings", icon: Settings, label: "Settings" },
  ];

  // Navigation items for operative users (field workers)
  const operativeNavItems = [
    { href: "/dashboard", icon: LayoutDashboard, label: "My Dashboard" },
    { href: "/my-tasks", icon: ClipboardList, label: "My Tasks" },
    { href: "/my-visits", icon: Calendar, label: "My Visits" },
    { href: "/my-schedule", icon: Calendar, label: "My Schedule" },
    { href: "/quotes", icon: FileText, label: "Quotes" },
    { href: "/contact-admin", icon: MessageSquare, label: "Contact Admin" },
    { href: "/internal-chat", icon: MessageSquare, label: "Team Chat" },
    { href: "/admin/settings", icon: Settings, label: "Settings" },
  ];

  // Navigation items for super admin
  const superAdminNavItems = [
    { href: "/admin/tenants", icon: Building, label: "Tenants" },
    { href: "/admin/analytics", icon: BarChart3, label: "Analytics" },
    { href: "/admin/system", icon: Monitor, label: "System Monitoring" },
    { href: "/admin/users", icon: Users, label: "User Management" },
    { href: "/admin/settings", icon: Settings, label: "Settings" },
  ];

  // Use the appropriate navigation items based on user role
  const navItems = isSuperAdmin
    ? superAdminNavItems
    : user?.role === "operative"
      ? operativeNavItems
      : adminNavItems;

  return (
    <div
      className={cn("flex flex-col main-sidebar h-full transition-all duration-300 bg-[#1E1E2D]")}
    >
      {/* Logo and App Name */}
      <div className="h-16 flex items-center px-4">
        <div className="flex items-center gap-3">
          <Image
            src="/Logo/Logo_pelican.png"
            alt="Pelican Logo"
            className={cn("w-auto")}
            width={80}
            height={80}
          />
        </div>
      </div>

      <div className="px-4 py-3">
        <div className="relative">
          <input
            type="text"
            placeholder="Quick Search"
            className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-full text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
          />
          <Search className="absolute right-3 top-2.5 h-4 w-4 text-white/60" />
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2 py-2 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent hover:scrollbar-thumb-white/30">
        <ul className="space-y-1">
          {navItems.map(item => {
            const isActive = pathname === item.href;
            return (
              <li key={item.href}>
                <button
                  onClick={() => router.push(item.href)}
                  title={isCollapsed ? item.label : ""}
                  className={cn(
                    "flex items-center w-full px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200",
                    isActive
                      ? "bg-orange-500 text-white shadow-lg"
                      : "text-white/80 hover:bg-white/10"
                  )}
                >
                  <item.icon
                    className={cn("h-5 w-5", isActive ? "text-white" : "text-white/70", {
                      "mr-0 mx-auto": isCollapsed,
                      "mr-3": !isCollapsed,
                    })}
                  />
                  {!isCollapsed && item.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom Actions */}
      <div className="p-3 border-t border-white/10">
        <ul className="space-y-1">
          <li>
            <button className="flex items-center gap-3 w-full px-3 py-2 rounded-md text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white"></button>
          </li>
          <li>
            <button
              onClick={() => router.push("/settings")}
              className="flex items-center w-full px-4 py-3 rounded-xl text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white transition-all duration-200"
            >
              <Settings className={cn("h-5 w-5 text-white/70", {})} />
            </button>
          </li>
          <li>
            <button
              onClick={logout}
              className="flex items-center w-full px-4 py-3 rounded-xl text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white transition-all duration-200"
            >
              <LogOut className={cn("h-5 w-5 text-white/70", {})} />
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}
