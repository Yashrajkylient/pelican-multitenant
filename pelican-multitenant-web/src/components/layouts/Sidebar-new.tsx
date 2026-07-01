// Sidebar.tsx
"use client";

import "./style.css";

import {
  BarChart3,
  BookTemplate,
  Bot,
  Briefcase,
  Building,
  Calendar,
  ChevronsLeft,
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
import { useEffect, useState } from "react";

import Image from "next/image";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";

type NavItem = {
  href?: string;
  icon: React.ElementType;
  label: string;
  submenu?: NavItem[];
};
interface ISiderbarInterface {
  callBackCollapse?: (action?: boolean) => void;
}

export default function Sidebar(props: ISiderbarInterface) {
  const { callBackCollapse } = props;
  const { user, logout, isSuperAdmin } = useAuth();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(true);

  const adminNavItems: NavItem[] = [
    { href: "/admin/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    {
      label: "Records",
      icon: Briefcase,
      submenu: [
        { href: "/admin/customers", icon: Users, label: "Customers" },
        { href: "/admin/leads", icon: UserPlus, label: "Leads" },
        { href: "/admin/projects", icon: Briefcase, label: "Projects" },
        { href: "/admin/project-templates", icon: BookTemplate, label: "Templates" },
        { href: "/admin/tasks", icon: ClipboardList, label: "Tasks" },
        { href: "/admin/admin-tasks", icon: ShieldCheck, label: "Admin Tasks" },
        { href: "/admin/site-visits", icon: Calendar, label: "Site Visits" },
        { href: "/admin/quotes", icon: FileText, label: "Quotes" },
        { href: "/admin/invoices", icon: Receipt, label: "Invoices" },
        { href: "/admin/materials", icon: Package, label: "Materials" },
      ],
    },
    { href: "/admin/ai-assistant", icon: Bot, label: "Hey Trades AI" },
    { href: "/admin/internal-chat", icon: MessageSquare, label: "Internal Chat" },
    { href: "/admin/audit-logs", icon: Shield, label: "Audit Logs" },
    { href: "/admin/feedback", icon: Mail, label: "Feedback" },
    { href: "/admin/team", icon: UserCog, label: "Team" },
    { href: "/admin/reports", icon: BarChart3, label: "Reports" },
  ];

  // Navigation items for operative users (field workers)
  const operativeNavItems: NavItem[] = [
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
  const superAdminNavItems: NavItem[] = [
    { href: "/admin/tenants", icon: Building, label: "Tenants" },
    { href: "/admin/analytics", icon: BarChart3, label: "Analytics" },
    { href: "/admin/system", icon: Monitor, label: "System Monitoring" },
    { href: "/admin/users", icon: Users, label: "User Management" },
    { href: "/admin/settings", icon: Settings, label: "Settings" },
  ];

  // Use the appropriate navigation items based on user role
  const navItems: NavItem[] = isSuperAdmin
    ? superAdminNavItems
    : user?.role === "operative"
      ? operativeNavItems
      : adminNavItems;

  useEffect(() => {
    if (callBackCollapse) {
      callBackCollapse(collapsed);
    }
  }, [collapsed, callBackCollapse]);

  return (
    <div
      className={cn(
        "main-sidebar flex flex-col overflow-hidden transition-all duration-300",
        collapsed ? "w-16" : "w-64"
      )}
    >
      <div className="h-16 flex items-center px-4 gap-2">
        <Image src="/Logo/logo_pelican.svg" alt="Pelican Logo" width={30} height={30} />
        {!collapsed && <span className="text-white font-semibold text-lg">pelican</span>}
      </div>

      <div className="px-4 py-2">
        <div className="relative">
          <input
            type="text"
            placeholder="Quick Search"
            className="w-full px-3 py-1.5 bg-white/10 border border-white/20 rounded-full text-white placeholder-white/60 text-sm"
          />
          <Search className="absolute right-3 top-2 h-4 w-4 text-white/60" />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-2">
        <ul className="space-y-1">
          {navItems.map(item => {
            const isActive = location.pathname === item.href;
            return (
              <li
                key={item.label}
                className={`relative group ${item.submenu ? "has-submenu" : ""}`}
              >
                {item.submenu ? (
                  <div>
                    <button
                      className={cn(
                        "flex items-center gap-3 w-full px-3 py-2 rounded-md text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white transition-all",
                        isActive
                          ? "bg-orange-500 text-white shadow-lg"
                          : "text-white/80 hover:bg-white/10 hover:orange-500"
                      )}
                    >
                      <item.icon className="h-5 w-5" />
                      {!collapsed && <span>{item.label}</span>}
                    </button>
                    <ul
                      className={cn(
                        "mt-1 ml-6 bg-[#11153f] text-white rounded-md py-1 hidden group-hover:block"
                      )}
                    >
                      {item.submenu.map(subItem => (
                        <li key={subItem.href}>
                          <button
                            onClick={() => {
                              if (subItem.href) router.push(subItem.href);
                            }}
                            className="flex items-center w-full px-4 py-2 hover:bg-[#272c48] text-sm"
                          >
                            <subItem.icon className="mr-2 h-4 w-4" />
                            {subItem.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      if (item.href) router.push(item.href);
                    }}
                    className={cn(
                      "flex items-center gap-3 w-full px-3 py-2 rounded-md text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white",
                      isActive
                        ? "bg-orange-500 text-white shadow-lg"
                        : "text-white/80 hover:bg-white/10 hover:orange-500"
                    )}
                  >
                    <item.icon className="h-5 w-5" />
                    {!collapsed && <span>{item.label}</span>}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="p-3 border-t border-white/10">
        <ul className="space-y-1">
          <li>
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="flex items-center gap-3 w-full px-3 py-2 rounded-md text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white"
            >
              <ChevronsLeft className="h-5 w-5" />
              {!collapsed && <span>Collapse</span>}
            </button>
          </li>
          <li>
            <button
              onClick={() => router.push("/admin/setting")}
              className="flex items-center gap-3 w-full px-3 py-2 rounded-md text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white"
            >
              <Settings className="h-5 w-5" />
              {!collapsed && <span>Settings</span>}
            </button>
          </li>
          <li>
            <button
              onClick={logout}
              className="flex items-center gap-3 w-full px-3 py-2 rounded-md text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-5 w-5" />
              {!collapsed && <span>Logout</span>}
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}
