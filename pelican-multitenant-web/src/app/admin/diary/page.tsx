"use client";

import DiaryPage from "@/components/diary/DiaryPage";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";

export default function Diary() {
  return (
    <PermissionGuardWrapper 
      module="diary" 
      action={["view_calendar_week", "view_calendar_month", "view_calendar_day"]}
      mode="any"
    >
      <DiaryPage />
    </PermissionGuardWrapper>
  );
}
