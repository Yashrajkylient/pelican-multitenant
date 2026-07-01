"use client";

import { usePathname, useRouter, useParams } from "next/navigation";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { toTitleCase } from "@/lib/utils";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import React, { useEffect, useState } from "react";
import { useTaskStore } from "@/store/useTaskStore";
import { useSiteVisitStore } from "@/store/useSiteVisitStore";
import { getParam, safePathname } from "@/lib/nextNavigation";

export default function FloatingPageHeader() {
  const pathname = safePathname(usePathname());
  const router = useRouter();
  const params = useParams();
  const id = getParam(params, "id");
  const unsaved = useUnsavedChanges();
  const { task } = useTaskStore();
  const { siteVisit } = useSiteVisitStore();

  const [customBreadcrumbs, setCustomBreadcrumbs] = useState<Array<{
    label: string;
    path: string | null;
  }> | null>(null);

  const segments = pathname.split("/").filter(Boolean);

  useEffect(() => {
    const isTaskDetailsPage = pathname.startsWith("/admin/tasks/") && id;
    const isVisitDetailsPage = pathname.startsWith("/admin/site-visits/") && id;

    const fromProject = id ? sessionStorage.getItem(`from_project_${id}`) : null;

    if (isTaskDetailsPage && task?.project_id && task?.project_title && fromProject === "true") {
      setCustomBreadcrumbs([
        { label: "Home", path: "/admin/dashboard" },
        { label: task.project_title, path: `/admin/project/${task.project_id}?tab=tasks` },
        { label: "Task", path: `/admin/project/${task.project_id}?tab=tasks` },
        { label: "Details", path: null },
      ]);
    } else if (isVisitDetailsPage && fromProject === "true") {
      if (siteVisit?.project_id && siteVisit?.project_title) {
        setCustomBreadcrumbs([
          { label: "Home", path: "/admin/dashboard" },
          {
            label: siteVisit.project_title,
            path: `/admin/project/${siteVisit.project_id}?tab=visits`,
          },
          { label: "Visit", path: `/admin/project/${siteVisit.project_id}?tab=visits` },
          { label: "Details", path: null },
        ]);
      } else if (siteVisit && (!siteVisit.project_id || !siteVisit.project_title)) {
        if (id) sessionStorage.removeItem(`from_project_${id}`);
        setCustomBreadcrumbs(null);
      } else {
        setCustomBreadcrumbs(null);
      }
    } else {
      if (!isTaskDetailsPage && !isVisitDetailsPage && id) {
        sessionStorage.removeItem(`from_project_${id}`);
      }
      setCustomBreadcrumbs(null);
    }
  }, [pathname, id, task, siteVisit]);

  if (customBreadcrumbs) {
    return (
      <Breadcrumb aria-label="breadcrumb" className="mb-6 flex items-center space-x-2">
        <BreadcrumbList>
          {customBreadcrumbs.map((crumb, idx) => (
            <React.Fragment key={idx}>
              <BreadcrumbItem>
                {crumb.path ? (
                  <BreadcrumbLink
                    onClick={e => {
                      e.preventDefault();
                      if (unsaved?.hasUnsavedChanges) {
                        unsaved.requestNavigation(crumb.path!);
                      } else {
                        router.push(crumb.path!);
                      }
                    }}
                  >
                    {crumb.label}
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                )}
              </BreadcrumbItem>

              {idx < customBreadcrumbs.length - 1 && <BreadcrumbSeparator />}
            </React.Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
    );
  }

  // Default breadcrumb logic
  const isDynamicId = (segment?: string) =>
    !!segment && (/^\d+$/.test(segment) || /^[0-9a-fA-F-]{8,}$/.test(segment));

  const pageSegments = segments.slice(1); // remove "admin"

  let filteredSegments: string[] = [];

  // Handle ID logic
  if (isDynamicId(pageSegments.at(-1))) {
    // e.g. /admin/invoices/43 → show Details
    filteredSegments = [...pageSegments.slice(0, -1), "details"];
  } else if (pageSegments.length > 1 && isDynamicId(pageSegments.at(-2))) {
    // e.g. /admin/invoices/43/edit → skip ID, keep "edit"
    filteredSegments = [...pageSegments.slice(0, -2), pageSegments.at(-1)!];
  } else {
    filteredSegments = [...pageSegments];
  }

  // Build breadcrumbs
  let breadcrumbs = filteredSegments.map((segment, index) => {
    const label = toTitleCase(segment);
    const path =
      index < filteredSegments.length - 1
        ? `/${segments[0]}/${filteredSegments.slice(0, index + 1).join("/")}`
        : null;

    return { label, path };
  });

  // Always prepend Home if not already there
  if (segments[1]?.toLowerCase() !== "dashboard") {
    breadcrumbs = [{ label: "Home", path: "/admin/dashboard" }, ...breadcrumbs];
  } else {
    // On dashboard page, show "Home" breadcrumb
    breadcrumbs = [{ label: "Home", path: null }];
  }

  return (
    <Breadcrumb aria-label="breadcrumb" className="mb-6 flex items-center space-x-2">
      <BreadcrumbList>
        {breadcrumbs.map((crumb, idx) => (
          <React.Fragment key={idx}>
            <BreadcrumbItem>
              {crumb.path ? (
                <BreadcrumbLink
                  onClick={() => {
                    if (unsaved?.hasUnsavedChanges) {
                      unsaved.requestNavigation(crumb.path!);
                    } else {
                      router.push(crumb.path!);
                    }
                  }}
                >
                  {crumb.label}
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
              )}
            </BreadcrumbItem>

            {idx < breadcrumbs.length - 1 && <BreadcrumbSeparator />}
          </React.Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
