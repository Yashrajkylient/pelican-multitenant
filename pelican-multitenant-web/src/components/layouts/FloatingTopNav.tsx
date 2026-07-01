"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Bell, ChevronDown, Loader2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getNotificationIcon, getTimeAgo } from "@/lib/notificationUtils";
import { markAllNotificationsAsRead, markNotificationAsRead } from "@/services/notificationService";

import { Button } from "@/components/ui/button";
import { Clock } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getNotificationDetailRoute } from "@/lib/notificationRouteMapper";
import { sanitizeUrl } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCommonStore } from "@/store/commonStore";
import { useNotificationsList } from "@/hooks/useNotificationsList";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useUnreadCount } from "@/hooks/useUnreadCount";

export default function FloatingTopNav() {
  const { user, logout } = useAuth();
  const { tenant } = useCommonStore();
  const [isProfileExpanded, setIsProfileExpanded] = useState(false);

  const { setShowWelcomePopup } = useAuth();
  const router = useRouter();

  // Fetch real-time unread count from Firestore
  const { unreadCount } = useUnreadCount({
    tenantId: user?.tenantId,
    userId: user?.id,
  });

  // Fetch notifications from API
  const { notifications, loading, refetch } = useNotificationsList();

  const handleNotificationsClick = async () => {
    try {
      const result = await markAllNotificationsAsRead();

      if (result?.success) {
        refetch();
      }
    } catch (error) {
      // optional: handle error silently or show toast
    } finally {
      router.push("/admin/notifications");
    }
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

  const popupHandler = () => {
    const checklistComplete =
      !!tenant?.company_name &&
      !!tenant?.vat_number &&
      !!tenant?.trade_categories?.[0]?.name &&
      !!tenant?.registered_address &&
      !!tenant?.logo_url;

    const tourAvailable = tenant?.isTourDataAvailable;

    if (!checklistComplete || !tourAvailable) {
      setShowWelcomePopup(true);
      router.push("/admin/dashboard");
    } else {
      // Navigate based on user role
      if (user?.roleName?.toLowerCase() === "admin") {
        router.push("/admin/settings/company");
      } else {
        router.push("/admin/settings/my-profile");
      }
    }
  };

  return (
    <div className="fixed top-4 right-4 z-50">
      <div className="flex items-center gap-3">
        {/* Notifications */}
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
              className="relative h-10 w-10 rounded-[12px] bg-[#E0E0FE] hover:bg-[#E0E0FE] shadow-lg"
            >
              <Bell className=" text-[#100E42E5] text-[18px] bell-icon" />
              {(unreadCount ?? 0) > 0 && (
                <span className="absolute -top-2 -right-1 h-6 w-6 bg-orange-500 rounded-full flex items-center justify-center text-xs font-medium text-white">
                  {(unreadCount ?? 0) > 99 ? "99+" : (unreadCount ?? 0)}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-0 " align="end">
            <div className="notification-popup">
              <div className="noti-header border-b text-[#242424] text-base p-3 pb-3 font-semibold">
                Notification
              </div>
              <h4 className="text-[#49454F] text-xs p-2">
                Showing all {notifications.length} notification
                {notifications.length !== 1 ? "s" : ""}
              </h4>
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
                          className={`flex items-start gap-3 p-2 hover:bg-slate-50 border m-2 border-b-0 mb-0 rounded-md transition-colors ${
                            !notification.is_read ? "bg-[#FFF0E5] border-[#FFBB99]" : ""
                          }`}
                        >
                          <div
                            className={`flex w-[32px] h-[32px] rounded-full items-center justify-center bg-[#ECF1FA] border-[#2924A8] text-[#2924A8] ${
                              !notification.is_read ? "bg-[#fff] text-[#FF5500]" : ""
                            }`}
                          >
                            <Icon className="h-4 w-4 mt-0.5 text-slate-600" />
                          </div>
                          <div className="flex flex-col items-start gap-1 flex-1">
                            <div className="flex items-center justify-between w-full gap-2">
                              <p className="text-sm font-medium text-left  break-all ">
                                {notification.title}
                              </p>
                              {!notification.is_read && (
                                <span className="text-xs bg-[#ff5500] text-white px-2 py-0.5 rounded">
                                  Unread
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground text-left text-[#474747] break-all ">
                              {notification.body}
                            </p>
                            <p className="text-xs text-[#4A4950] text-left flex items-center gap-2">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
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
            </div>
            <div className="border-t">
              <Button
                variant="ghost"
                className="w-full text-[#ff5500] p-0"
                onClick={handleNotificationsClick}
              >
                View all
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        {/* User Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className={`rounded-[12px] bg-[#ff5500] hover:bg-[#ff5500] shadow-lg transition-all duration-200 ${
                isProfileExpanded ? "px-2" : "px-2"
              }`}
              onMouseEnter={() => setIsProfileExpanded(true)}
              onMouseLeave={() => setIsProfileExpanded(false)}
            >
              <div className="flex items-center gap-2">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={sanitizeUrl(user.profile_picture_url, "")} />
                  <AvatarFallback className="bg-orange-500 text-white text-sm">
                    {getUserInitials()}
                  </AvatarFallback>
                </Avatar>

                {isProfileExpanded && (
                  <div className="flex flex-col items-start">
                    <span className="text-sm font-medium text-white leading-none">{user.name}</span>
                    <span className="text-xs text-white leading-none mt-1">{user.roleName}</span>
                  </div>
                )}

                <ChevronDown className="h-4 w-4 text-white" />
              </div>
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent className="w-56" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none">{user.name}</p>
                <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
              </div>
            </DropdownMenuLabel>

            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={popupHandler}>Account Settings</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push("/admin/audit-trails")}>
              Audit Trails
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={logout}>Logout</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
