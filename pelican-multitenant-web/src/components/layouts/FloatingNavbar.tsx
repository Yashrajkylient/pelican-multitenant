"use client";

import {
  Calendar,
  ChevronLeft,
  ChevronsLeft,
  ChevronsLeftRight,
  ChevronsRight,
  Clipboard,
  Database,
  FileClock,
  FileText,
  Headset,
  HomeIcon,
  Layers,
  Layers2,
  LogOut,
  Search,
  Settings,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { GlobalSearchModule, GlobalSearchResultItem } from "@/types/commonTypes";
import GlobalSearchPanel, { moduleMeta } from "./GlobalSearchPanel";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { safePathname } from "@/lib/nextNavigation";
import { useAuth } from "@/contexts/AuthContext";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useSidebarContext } from "./FloatingLayout";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  href: string;
  icon: LucideIcon;
  label: string;
  children?: NavItem[];
}

export default function FloatingNavbar() {
  const { logout, user } = useAuth();
  const router = useRouter();
  const pathname = safePathname(usePathname());
  const { isCollapsed, setIsCollapsed } = useSidebarContext();
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [viewportHeight, setViewportHeight] = useState<number>(0);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchPanelRef = useRef<HTMLDivElement | null>(null);
  const searchTriggerRef = useRef<HTMLDivElement | null>(null);
  const [floatingBox, setFloatingBox] = useState<{
    inputTop: number;
    inputLeft: number;
    inputHeight: number;
    width: number;
  }>({ inputTop: 0, inputLeft: 0, inputHeight: 0, width: 360 });

  const leadsPerm = useModulePermissions("leads");
  const customersPerm = useModulePermissions("customers");
  const projectsPerm = useModulePermissions("projects");
  const visitsPerm = useModulePermissions("visits");
  const tasksPerm = useModulePermissions("tasks");
  const internalTasksPerm = useModulePermissions("internal_tasks");
  const quotesPerm = useModulePermissions("quotes");
  const invoicesPerm = useModulePermissions("invoices");

  const moduleViewMap: Record<string, boolean> = {
    "/admin/leads": leadsPerm.canAdd || leadsPerm.canView,
    "/admin/customers": customersPerm.canAdd || customersPerm.canView,
    "/admin/project": projectsPerm.canAdd || projectsPerm.canView,
    "/admin/site-visits": visitsPerm.canAdd || visitsPerm.canView,
    "/admin/tasks": tasksPerm.canAdd || tasksPerm.canView,
    "/admin/internal-tasks": internalTasksPerm.canAdd || internalTasksPerm.canView,
    "/admin/quotes": quotesPerm?.canCreate || quotesPerm?.canView,
    "/admin/invoices": invoicesPerm?.canCreate || invoicesPerm?.canView,
  };

  const closeSearchPanel = useCallback(() => {
    setIsSearchOpen(false);
    setSearchQuery("");
  }, []);

  const updatePanelPosition = useCallback(() => {
    if (typeof window === "undefined") return;
    const trigger = searchTriggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const expandedWidth = Math.max(rect.width + 160, 420);
    setFloatingBox({
      inputTop: rect.top,
      inputLeft: rect.left,
      inputHeight: rect.height,
      width: expandedWidth,
    });
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setViewportHeight(window.innerHeight);
      const handleResize = () => setViewportHeight(window.innerHeight);
      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    }
  }, []);

  useEffect(() => {
    if (!isSearchOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeSearchPanel();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isSearchOpen, closeSearchPanel]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        searchPanelRef.current &&
        !searchPanelRef.current.contains(target) &&
        !searchTriggerRef.current?.contains(target as Node)
      ) {
        closeSearchPanel();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isSearchOpen, closeSearchPanel]);

  useEffect(() => {
    if (isSearchOpen) {
      updatePanelPosition();
      const timeout = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
      const handleReposition = () => updatePanelPosition();
      window.addEventListener("resize", handleReposition);
      window.addEventListener("scroll", handleReposition, true);
      return () => {
        clearTimeout(timeout);
        window.removeEventListener("resize", handleReposition);
        window.removeEventListener("scroll", handleReposition, true);
      };
    }
  }, [isSearchOpen, updatePanelPosition]);

  const handleResultNavigate = (item: GlobalSearchResultItem) => {
    const moduleKey =
      (item.module as GlobalSearchModule) in moduleMeta
        ? (item.module as GlobalSearchModule)
        : "all";
    const meta = moduleMeta[moduleKey];
    const detailRoute = meta?.getDetailRoute?.(item);
    const destination = detailRoute || meta?.route || "/admin/dashboard";
    if (!destination) return;

    const params = new URLSearchParams();
    if (!detailRoute && searchQuery) {
      params.set("search", searchQuery.trim());
    }

    router.push(`${destination}${params.toString() ? `?${params}` : ""}`);
    closeSearchPanel();
  };

  const adminNavItems: NavItem[] = [
    { href: "/admin/dashboard", icon: HomeIcon, label: "Home" },
    { href: "/admin/diary", icon: Calendar, label: "Diary" },
    {
      href: "#records",
      icon: Database,
      label: "Records",
      children: [
        { href: "/admin/leads", icon: UserPlus, label: "Leads" },
        { href: "/admin/customers", icon: User, label: "Customers" },
        { href: "/admin/project", icon: Layers, label: "Projects" },
        { href: "/admin/site-visits", icon: Layers2, label: "Visits" },
        { href: "/admin/tasks", icon: ChevronsLeftRight, label: "Tasks" },
        { href: "/admin/quotes", icon: FileClock, label: "Quotes" },
        { href: "/admin/invoices", icon: FileText, label: "Invoices" },
        { href: "/admin/internal-tasks", icon: Clipboard, label: "Internal Tasks" },
      ].filter(item => moduleViewMap[item.href]),
    },
  ];

  const navItems = adminNavItems;

  const handleChildClick = (child: NavItem) => {
    router.push(child.href);
    setExpandedGroup(null);
  };

  const handleMouseEnter = (itemLabel: string) => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setExpandedGroup(itemLabel);
  };

  const handleMouseLeave = () => {
    hoverTimeoutRef.current = setTimeout(() => setExpandedGroup(null), 300);
  };

  return (
    <div className="fixed left-4 top-4 bottom-4 z-50">
      <div
        className={cn(
          "h-full bg-[#100E42] rounded-2xl shadow-2xl transition-all duration-300 flex flex-col",
          isCollapsed ? "w-16" : "w-64"
        )}
      >
        {/* Header */}
        <div className="p-4">
          <div className="flex items-center justify-between">
            <Link href="/admin/dashboard">
              {!isCollapsed ? (
                <Image
                  src="/Logo/logo.png"
                  alt="Pelican Logo"
                  className="h-10 w-auto cursor-pointer"
                  width={100}
                  height={100}
                />
              ) : (
                <Image
                  src="/Logo/subtract.png"
                  alt="Pelican Logo"
                  className="h-8 w-auto cursor-pointer"
                  width={100}
                  height={100}
                />
              )}
            </Link>
          </div>
        </div>

        {/* Quick Search */}
        <div className="px-4 py-2 flex justify-center">
          {!isCollapsed ? (
            <div className="relative w-full mobile-search" ref={searchTriggerRef}>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Quick Search"
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)}
                onFocus={() => setIsSearchOpen(true)}
                className={cn(
                  "w-full px-4 py-2 bg-[#252353] border rounded-full text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 transition pr-10"
                )}
              />
              <button
                type="button"
                onClick={() => {
                  if (searchQuery) {
                    setSearchQuery("");
                  } else {
                    setIsSearchOpen(true);
                    searchInputRef.current?.focus();
                  }
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-200 hover:text-white"
              >
                {searchQuery ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              </button>
              {isSearchOpen && (
                <GlobalSearchPanel
                  ref={searchPanelRef}
                  floatingBox={floatingBox}
                  searchQuery={searchQuery}
                  onResultNavigate={handleResultNavigate}
                />
              )}
            </div>
          ) : (
            <div ref={searchTriggerRef}>
              <button
                onClick={() => {
                  setIsCollapsed(false);
                  setTimeout(() => {
                    setIsSearchOpen(true);
                    searchInputRef.current?.focus();
                  }, 100);
                }}
                className="main-left-menu flex items-center justify-center w-10 h-10 bg-[#252353] rounded-full hover:bg-[#2f2d6b] transition"
              >
                <Search className="h-5 w-5 text-slate-300" />
              </button>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-2 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-600 scrollbar-track-slate-800">
          <ul className="space-y-1">
            {navItems.map(item => {
              const hasChildren = !!item.children?.length;
              const isParentActive = item.children?.some(child => pathname.startsWith(child.href));
              const isActive = pathname === item.href || isParentActive;

              return (
                <li key={item.href} className="relative">
                  <button
                    onClick={() => !hasChildren && router.push(item.href)}
                    onMouseEnter={() => hasChildren && handleMouseEnter(item.label)}
                    onMouseLeave={() => hasChildren && handleMouseLeave()}
                    className={cn(
                      "main-left-menu flex items-center w-full px-4 py-3 text-sm font-medium transition-all duration-200",
                      isActive
                        ? "bg-[#100E42] text-white border-l-4 border-orange-500"
                        : "text-slate-300 hover:bg-[#0A0828] hover:text-white"
                    )}
                  >
                    <item.icon
                      className={cn(
                        "h-5 w-5",
                        isCollapsed ? "mx-auto" : "mr-3",
                        isActive ? "text-white" : "text-slate-400"
                      )}
                    />
                    {!isCollapsed && <span className="flex-1 text-left">{item.label}</span>}
                    {hasChildren && !isCollapsed && (
                      <ChevronLeft
                        className={cn(
                          "h-4 w-4 transition-transform duration-300 ease-in-out",
                          expandedGroup === item.label ? "rotate-180" : "rotate-0"
                        )}
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Floating Submenu (hover only) */}
        {expandedGroup &&
          viewportHeight > 0 &&
          (() => {
            const itemIndex = navItems.findIndex(item => item.label === expandedGroup);
            const baseOffset = 80;
            const itemHeight = 70;
            const buttonTop = baseOffset + itemIndex * itemHeight;
            const submenuItems =
              navItems.find(item => item.label === expandedGroup)?.children || [];
            const submenuHeight = submenuItems.length * 40 + 16;

            let submenuTop = buttonTop;
            if (buttonTop + submenuHeight > viewportHeight - 20) {
              submenuTop = Math.max(20, viewportHeight - submenuHeight - 20);
            }

            return (
              <div
                className="fixed z-[9999] transition-all"
                style={{ top: submenuTop, left: isCollapsed ? 88 : 280 }}
                onMouseEnter={() => handleMouseEnter(expandedGroup)}
                onMouseLeave={handleMouseLeave}
              >
                <div className="w-52 bg-[#252353] rounded-lg shadow-2xl py-2 border border-slate-700">
                  {submenuItems.map(child => {
                    const isChildActive = pathname.startsWith(child.href);
                    return (
                      <button
                        key={child.href}
                        onClick={() => handleChildClick(child)}
                        className={cn(
                          "flex items-center w-full px-4 py-2 text-sm font-medium transition-all duration-200",
                          isChildActive
                            ? "bg-[#100E42] text-white border-l-4 border-orange-500"
                            : "text-slate-300 hover:bg-[#100E42] hover:text-white"
                        )}
                      >
                        <child.icon className="h-4 w-4 mr-3 text-slate-400" />
                        {child.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

        {/* Bottom Actions */}
        <div>
          <div className="space-y-1">
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="main-left-menu flex items-center w-full px-4 py-3 text-sm font-medium text-slate-300 hover:bg-[#0A0828] hover:text-white transition-all duration-200"
            >
              {isCollapsed ? (
                <ChevronsRight className="h-4 w-4 mx-auto" />
              ) : (
                <>
                  <ChevronsLeft className="h-4 w-4 mr-3" />
                  Collapse
                </>
              )}
            </button>

            {!isCollapsed && (
              <>
                <button
                  onClick={() => router.push("/admin/help")}
                  className={cn(
                    "flex items-center w-full px-4 py-3 text-sm font-medium transition-all duration-200",
                    pathname.startsWith("/admin/help")
                      ? "bg-[#100E42] text-white border-l-4 border-orange-500"
                      : "text-slate-300 hover:bg-[#0A0828] hover:text-white"
                  )}
                >
                  <Headset
                    className={cn(
                      "h-6 w-6 mr-3",
                      pathname.startsWith("/admin/help") ? "text-white" : "text-slate-300"
                    )}
                  />
                  Support
                </button>

                <button
                  onClick={() =>
                    router.push(
                      user?.role?.toLowerCase() === "admin"
                        ? "/admin/settings/company"
                        : "/admin/settings/my-profile"
                    )
                  }
                  className={cn(
                    "flex items-center w-full px-4 py-3 text-sm font-medium transition-all duration-200",
                    pathname.startsWith("/admin/settings")
                      ? "bg-[#100E42] text-white border-l-4 border-orange-500"
                      : "text-slate-300 hover:bg-[#0A0828] hover:text-white"
                  )}
                >
                  <Settings
                    className={cn(
                      "h-6 w-6 mr-3",
                      pathname.startsWith("/admin/settings") ? "text-white" : "text-slate-300"
                    )}
                  />
                  Settings
                </button>

                <button
                  onClick={logout}
                  className="flex items-center w-full px-4 py-3 text-sm font-medium text-slate-300 hover:bg-[#0A0828] hover:text-white transition-all duration-200 rounded-b-2xl"
                >
                  <LogOut className="h-6 w-6 mr-3" />
                  Logout
                </button>
              </>
            )}

            {isCollapsed && (
              <div className="flex flex-col items-center space-y-2 py-3">
                <button
                  onClick={() => router.push("/admin/help")}
                  className={cn(
                    "p-2 rounded-full transition-all duration-200",
                    pathname.startsWith("/admin/help")
                      ? "bg-[#100E42] text-white"
                      : "hover:bg-[#0A0828] text-slate-300"
                  )}
                >
                  <Headset
                    className={cn(
                      "h-5 w-5",
                      pathname.startsWith("/admin/help") ? "text-white" : "text-slate-300"
                    )}
                  />
                </button>

                <button
                  onClick={() =>
                    router.push(
                      user?.role?.toLowerCase() === "admin"
                        ? "/admin/settings/company"
                        : "/admin/settings/my-profile"
                    )
                  }
                  className={cn(
                    "p-2 rounded-full transition-all duration-200",
                    pathname.startsWith("/admin/settings")
                      ? "bg-[#100E42] text-white"
                      : "hover:bg-[#0A0828] text-slate-300"
                  )}
                >
                  <Settings
                    className={cn(
                      "h-5 w-5",
                      pathname.startsWith("/admin/settings") ? "text-white" : "text-slate-300"
                    )}
                  />
                </button>

                <button
                  onClick={logout}
                  className="p-2 rounded-full hover:bg-[#0A0828] transition-all duration-200"
                >
                  <LogOut className="h-5 w-5 text-slate-300" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
