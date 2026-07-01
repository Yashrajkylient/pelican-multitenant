import { cn, getStatusColor } from "@/lib/utils";

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export default function StatusBadge({ status, className }: StatusBadgeProps) {
  const formatStatus = (status: string) => {
    return status.replace(/[-_]/g, " ").replace(/\b\w/g, char => char.toUpperCase());
  };

  // Get colors
  const textColor = getStatusColor(status, "text");
  const borderColor = getStatusColor(status, "border");

  return (
    <span
      className={cn(
        "px-2 py-1 text-xs font-medium rounded-lg border inline-block whitespace-nowrap",
        getStatusColor(status, "bg"),
        textColor,
        borderColor,
        className
      )}
    >
      {formatStatus(status)}
    </span>
  );
}
