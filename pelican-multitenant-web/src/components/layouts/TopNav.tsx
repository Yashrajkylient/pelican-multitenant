"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  ChevronDown,
  FileText,
  Headset,
  LayoutDashboard,
  Loader2,
  Mail,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Settings,
  Shield,
  Users,
  Users2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { getNotificationIcon, getTimeAgo } from "@/lib/notificationUtils";
import { markAllNotificationsAsRead, markNotificationAsRead } from "@/services/notificationService";
import { usePathname, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import Image from "next/image";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn, sanitizeUrl } from "@/lib/utils";
import { getNotificationDetailRoute } from "@/lib/notificationRouteMapper";
import { safePathname } from "@/lib/nextNavigation";
import { useAuth } from "@/contexts/AuthContext";
import { useNotificationsList } from "@/hooks/useNotificationsList";
import { useState } from "react";
import { useUnreadCount } from "@/hooks/useUnreadCount";

export default function AdminNavigation() {
  const pathname = safePathname(usePathname());
  const router = useRouter();
  const { user, logout } = useAuth();
  const { unreadCount } = useUnreadCount({
    tenantId: user?.tenantId,
    userId: user?.id,
  });
  const { notifications, loading, refetch } = useNotificationsList();
  const handleNotificationsClick = async () => {
    try {
      const result = await markAllNotificationsAsRead();

      if (result?.success) {
        refetch();
      }
    } catch (error) {
      // Error intentionally ignored or can be handled with UI feedback
    } finally {
      router.push("/admin/notifications");
    }
  };

  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const mainNavItems = [
    { href: "/admin/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    { href: "/admin/customers", icon: Users, label: "Customers" },
    { href: "/admin/project", icon: Briefcase, label: "Projects" },
    { href: "/admin/site-visits", icon: Calendar, label: "Visits" },
  ];

  const moreMenuItems = [
    { href: "/admin/diary", icon: BookOpen, label: "Diary" },
    { href: "/admin/leads", icon: Users, label: "Leads" },
    { href: "/admin/tasks", icon: Briefcase, label: "Tasks" },
    { href: "/admin/internal-tasks", icon: Shield, label: "Internal Tasks" },
    { href: "/admin/quotes", icon: FileText, label: "Quotes" },
    { href: "/admin/invoices", icon: FileText, label: "Invoices" },
    { href: "/admin/materials", icon: Briefcase, label: "Materials" },
    { href: "/admin/internal-communication", icon: MessageSquare, label: "Internal Chat" },
    { href: "/admin/settings", icon: Settings, label: "Settings" },
    { href: "/admin/reports", icon: BarChart3, label: "Reports" },
    { href: "/admin/feedback", icon: Mail, label: "Feedback" },
    { href: "/admin/help", icon: Headset, label: "Support" },
    { href: "/admin/team", icon: Users2, label: "Team" },
    { href: "/admin/notifications", icon: Bell, label: "Notifications" },
  ];

  const handleNavigation = (href: string) => {
    router.push(href);
    setIsMoreOpen(false);
  };
  if (!user) return null;
  const getUserInitials = () => {
    if (user.name) {
      return user.name
        .split(" ")
        .map(n => n[0])
        .join("")
        .toUpperCase();
    }
    return (user.email || "U").charAt(0).toUpperCase();
  };

  return (
    <>
      {/* ================= TOP NAV ================= */}
      <header className="h-16 bg-[#100E42] fixed md:sticky w-full top-0 z-40">
        <div className="h-full px-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Hamburger */}
            <Button
              variant="ghost"
              size="icon"
              className="text-white"
              onClick={() => setIsMoreOpen(true)}
            >
              <Menu className="h-6 w-6" />
            </Button>

            <Image
              src="/Logo/m_logo.png" // or /logo.png
              alt="Company Logo"
              width={100}
              height={50}
              priority
            />
          </div>
          {/* User menu */}
          <div className="flex items-center gap-4">
            <Popover
              onOpenChange={open => {
                if (open) {
                  refetch();
                }
              }}
            >
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative h-10 w-10 rounded-full bg-white shadow-lg hover:bg-slate-50"
                >
                  <Bell className="h-5 w-5 text-slate-600" />
                  {(unreadCount ?? 0) > 0 && (
                    <span className="absolute -top-2 -right-1 h-6 w-6 bg-orange-500 rounded-full flex items-center justify-center text-xs font-medium text-white">
                      {(unreadCount ?? 0) > 99 ? "99+" : (unreadCount ?? 0)}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-0" align="end">
                <div className="flex items-center justify-between p-4 border-b">
                  <h4 className="font-medium">
                    Showing all {notifications.length} notification
                    {notifications.length !== 1 ? "s" : ""}
                  </h4>
                </div>
                <ScrollArea className="h-[400px]">
                  <div className="flex flex-col">
                    {loading ? (
                      <div className="flex items-center justify-center h-full py-12">
                        <div className="flex flex-col items-center gap-2">
                          <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
                          <p className="text-sm text-muted-foreground">Fetching notifications...</p>
                        </div>
                      </div>
                    ) : notifications.length > 0 ? (
                      notifications.map(notification => {
                        const Icon = getNotificationIcon(String(notification.category ?? ""));
                        // Get the route based on category and notification data
                        const detailRoute = getNotificationDetailRoute(
                          notification.category || "",
                          notification.data || {}
                        );

                        return (
                          <button
                            key={notification.id}
                            onClick={async () => {
                              try {
                                // Mark notification as read if it's unread
                                if (!notification.is_read) {
                                  await markNotificationAsRead(notification.id);
                                  // Refresh notifications to update UI
                                  refetch();
                                }
                              } catch (error) {}

                              // Navigate to detail page
                              const redirectUrl =
                                detailRoute || notification.action_url || "/admin/notifications";
                              const safeUrl = redirectUrl.startsWith("/")
                                ? redirectUrl
                                : "/admin/notifications";
                              router.push(safeUrl);
                            }}
                            className={`flex items-start gap-3 p-4 hover:bg-slate-50 border-b transition-colors ${
                              !notification.is_read ? "bg-[#FFF0E5]" : ""
                            }`}
                          >
                            <Icon className="h-4 w-4 mt-0.5 text-slate-600" />
                            <div className="flex flex-col items-start gap-1 flex-1">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-left">
                                  {notification.title}
                                </p>
                                {!notification.is_read && (
                                  <span className="text-xs bg-orange-500 text-white px-2 py-0.5 rounded">
                                    Unread
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground text-left  break-all ">
                                {notification.body}
                              </p>
                              <p className="text-xs text-orange-600 text-left">
                                {getTimeAgo(notification.created_at)}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    ) : (
                      <div className="flex items-center justify-center h-24 text-muted-foreground">
                        <p className="text-sm">No unread notifications</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
                <div className="border-t">
                  <Button variant="ghost" className="w-full" onClick={handleNotificationsClick}>
                    View all notifications
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button className=" bg-orange-500 hover:bg-orange-600 rounded-full px-2 py-2">
                  {/* <Avatar className="h-8 w-8">
                  <AvatarImage src={user?.avatar} />
                  <AvatarFallback>
                    {user?.name?.[0]}
                  </AvatarFallback>
                </Avatar> */}
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={sanitizeUrl(user?.profile_picture_url, "")} />
                    <AvatarFallback className="bg-orange-500 text-white text-sm">
                      {getUserInitials()}
                    </AvatarFallback>
                  </Avatar>
                  <ChevronDown className="h-4 w-4 text-white ml-1" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => router.push("/admin/audit-trails")}>
                  Audit Trails
                </DropdownMenuItem>
                <DropdownMenuItem onClick={logout}>Logout</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* ================= BOTTOM NAV (MOBILE ONLY) ================= */}
      <nav className="fixed bottom-0 left-0 right-0 h-16 bg-white border-t z-30 sm:hidden">
        <div className="grid grid-cols-5 h-full">
          {mainNavItems.map(item => {
            const isActive = pathname.startsWith(item.href);
            return (
              <button
                key={item.href}
                onClick={() => handleNavigation(item.href)}
                className={cn(
                  "flex flex-col items-center justify-center",
                  isActive ? "text-orange-500" : "text-slate-600"
                )}
              >
                <item.icon className="h-5 w-5" />
                <span className="text-xs mt-1">{item.label}</span>
              </button>
            );
          })}

          <button
            onClick={() => setIsMoreOpen(true)}
            className="flex flex-col items-center justify-center text-slate-600"
          >
            <MoreHorizontal className="h-5 w-5" />
            <span className="text-xs mt-1">More</span>
          </button>
        </div>
      </nav>

      {/* ================= MORE MENU SHEET ================= */}
      <Sheet open={isMoreOpen} onOpenChange={setIsMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl max-h-[85vh]">
          <SheetHeader>
            <SheetTitle>More Options</SheetTitle>
          </SheetHeader>

          <div className="grid grid-cols-3 gap-3 pb-20">
            {moreMenuItems.map(item => {
              const isActive = pathname.startsWith(item.href);
              return (
                <button
                  key={item.href}
                  onClick={() => handleNavigation(item.href)}
                  className={cn(
                    "flex flex-col items-center p-3 rounded-lg border",
                    isActive
                      ? "border-orange-500 bg-orange-50 text-orange-600"
                      : "border-slate-200 text-slate-600"
                  )}
                >
                  <item.icon className="h-6 w-6 mb-2" />
                  <span className="text-xs text-center">{item.label}</span>
                </button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
