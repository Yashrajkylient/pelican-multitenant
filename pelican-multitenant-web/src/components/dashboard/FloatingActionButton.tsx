"use client";

import { Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { MODULE_PERMISSIONS } from "@/config/modulePermissions";
import { usePermissions } from "@/hooks/usePermissions";
import { useRouter } from "next/navigation";

interface FloatingActionButtonProps {
  onAddClick?: (type: string) => void;
}

export function FloatingActionButton({ onAddClick }: FloatingActionButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);

  const { can } = usePermissions();

  const allMenuItems = [
    { label: "New Invoice", type: "invoice", route: "/admin/invoices/add", permission: can("invoices", MODULE_PERMISSIONS.invoices.canCreate) },
    { label: "New Quote", type: "quote", route: "/admin/quotes/add", permission: can("quotes", MODULE_PERMISSIONS.quotes.canCreate) },
    { label: "New Task", type: "task", route: null, permission: can("tasks", MODULE_PERMISSIONS.tasks.canAdd) },
    { label: "New Visit", type: "visit", route: null, permission: can("visits", MODULE_PERMISSIONS.visits.canAdd) },
    { label: "New Project", type: "project", route: null, permission: can("projects", MODULE_PERMISSIONS.projects.canAdd) },
    { label: "New Customer", type: "customer", route: null, permission: can("customers", MODULE_PERMISSIONS.customers.canAdd) },
    { label: "New Lead", type: "lead", route: null, permission: can("leads", MODULE_PERMISSIONS.leads.canAdd) },
    { label: "New Internal Task", type: "internal-task", route: null, permission: can("internal_tasks", MODULE_PERMISSIONS.tasks.canAdd) },
  ];

  const menuItems = allMenuItems.filter(item => item.permission);

  const handleItemClick = (item: { type: string; route: string | null }) => {
    setIsOpen(false);
    if (item.route) router.push(item.route);
    else onAddClick?.(item.type);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        const target = event.target as HTMLElement;
        if (!target.closest('button[class*="h-14"]')) setIsOpen(false);
      }
    };

    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  if (menuItems.length === 0) return null;

  return (
    <div className="fixed bottom-[45px] right-6 z-[100]" ref={menuRef}>
      {/* Menu Items */}
      {isOpen && (
        <div className="absolute bottom-20 right-0 flex flex-col-reverse gap-2 z-[998]">
          {menuItems.map((item, index) => (
            <Button
              key={item.type}
              className="rounded-full px-4 py-2 h-auto whitespace-nowrap shadow-lg w-auto self-end"
              variant="default"
              style={{
                animation: `fadeInUp 0.2s ease-out ${index * 50}ms forwards`,
                opacity: 0,
              }}
              onClick={() => handleItemClick(item)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      )}

      {/* Floating Button */}
      <Button
        className="relative h-14 w-14 rounded-full transition-transform duration-300 z-[1000] flex items-center justify-center"
        variant="default"
        size="icon"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span
          className={`absolute transition-transform duration-300 ${isOpen ? "rotate-90 opacity-0" : "rotate-0 opacity-100"
            }`}
        >
          <Plus className="!h-6 !w-6" />
        </span>
        <span
          className={`absolute transition-transform duration-300 ${isOpen ? "rotate-0 opacity-100" : "-rotate-90 opacity-0"
            }`}
        >
          <X className="!h-6 !w-6" />
        </span>
      </Button>

      <style>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
