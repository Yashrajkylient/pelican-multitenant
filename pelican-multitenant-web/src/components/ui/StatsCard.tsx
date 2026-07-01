import { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown } from "lucide-react";

interface StatsCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon?: ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  className?: string;
}

export default function StatsCard({
  title,
  value,
  description,
  icon,
  trend,
  className
}: StatsCardProps) {
  return (
    <Card className={cn("shadow-sm", className)}>
      <CardContent className="p-4">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-sm font-medium text-slate-600 dark:text-slate-400">{title}</h3>
          {icon && (
            <span className="text-primary-600 bg-primary-50 dark:bg-primary-900/20 p-1 rounded">
              {icon}
            </span>
          )}
        </div>
        <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{value}</p>
        
        {(description || trend) && (
          <div className="mt-2 flex items-center text-xs">
            {trend && (
              <span className={`flex items-center ${trend.isPositive ? 'text-green-600' : 'text-red-600'}`}>
                {trend.isPositive ? (
                  <TrendingUp className="h-3 w-3 mr-1" />
                ) : (
                  <TrendingDown className="h-3 w-3 mr-1" />
                )}
                {trend.value}%
              </span>
            )}
            {description && (
              <span className="text-slate-500 dark:text-slate-400 ml-2">{description}</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
