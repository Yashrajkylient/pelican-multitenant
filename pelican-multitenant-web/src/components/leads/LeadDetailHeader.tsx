"use client";

import Link from "next/link";
import { Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LeadDetailHeaderProps {
  lead: Record<string, unknown> | null;
  onConvertToCustomer?: () => void;
}

export default function ProjectHeader({ lead, onConvertToCustomer }: LeadDetailHeaderProps) {
  return (
    <>
      <div className="flex items-center mb-4">
        <Link href="/admin/leads">
          <Button size="sm" className="mr-2">
            <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
            Back to Leads
          </Button>
        </Link>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">{String(lead?.name ?? "")}</h1>
          <p className="text-muted-foreground">
            {String(lead?.description ?? "") || "No description provided"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={onConvertToCustomer}>
            <Calendar className="h-4 w-4 mr-2" />
            Convert to Customer
          </Button>
        </div>
      </div>
    </>
  );
}
