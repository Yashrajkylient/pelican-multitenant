import {
  Calendar,
  ChevronsLeftRight,
  Clipboard,
  FileClock,
  FileText,
  HomeIcon,
  Layers,
  Layers2,
  PlusIcon,
  User,
  UserPlus,
  Users,
} from "lucide-react";
import { JSX, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ExtraAction = {
  label?: string;
  icon?: ReactNode;
  onClick?: () => void;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  className?: string;
  ariaLabel?: string;
};

interface PageTitleProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  extraActions?: ExtraAction[];
  children?: ReactNode;
}

export default function PageTitle({
  title,
  subtitle: _subtitle,
  actionLabel,
  onAction,
  extraActions,
  children,
}: PageTitleProps) {
  // Map titles to icons (JSX.Element type)
  const titleIcons: Record<string, JSX.Element> = {
    Dashboard: <HomeIcon className="inline h-6 w-6 mr-1 " />,
    Home: <HomeIcon className="inline h-6 w-6 mr-1 " />,
    Customers: <User className="inline h-6 w-6 mr-1 " />,
    Leads: <UserPlus className="inline h-6 w-6 mr-1 " />,
    Projects: <Layers className="inline h-6 w-6 mr-1 " />,
    "Site Visits": <Layers2 className="inline h-6 w-6 mr-1 " />,
    Tasks: <ChevronsLeftRight className="inline h-6 w-6 mr-1 " />,
    "User Management": <Users className="inline h-6 w-6 mr-1 " />,
    Quotes: <FileClock className="inline h-6 w-6 mr-1 " />,
    Invoices: <FileText className="inline h-6 w-6 mr-1 " />,
    "Internal Tasks": <Clipboard className="inline h-6 w-6 mr-1 " />,
    Diary: <Calendar className="inline h-6 w-6 mr-1 " />,
  };

  const Icon = titleIcons[title] ?? null;

  return (
    <div className="flex mb-4 sm:mb-6 flex-row sm:items-center justify-between space-y-3 sm:space-y-0">
      <div className="min-w-0 flex-1 flex items-center">
        {Icon}
        <h1 className="text-[18px] sm:text-2xl font-bold text-slate-800 dark:text-slate-100 truncate">
          {title}
        </h1>
      </div>

      <div className="flex items-center space-x-2 flex-shrink-0">
        {extraActions?.map((action, index) => (
          <Button
            key={index}
            variant={action.variant ?? "outline"}
            size={action.size ?? "default"}
            onClick={action.onClick}
            aria-label={action.ariaLabel ?? action.label}
            className={cn(
              "flex items-center justify-center w-[40px] h-[30px] md:w-[40px] md:h-[40px]",
              action.className
            )}
          >
            {action.icon}
            {action.label && <span className={action.icon ? "ml-2" : ""}>{action.label}</span>}
          </Button>
        ))}
        {children}

        {actionLabel && onAction && (
          <Button onClick={onAction} className="flex items-center w-full sm:w-auto justify-center">
            <PlusIcon className="mr-1 h-4 w-4" />
            <span className="sm:inline">{actionLabel}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
