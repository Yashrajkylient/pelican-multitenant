"use client";

import { useEffect } from "react";
import { useFormContext, useWatch } from "react-hook-form";

export default function UseRefreshGuard({ isEditMode = false }) {
  const methods = useFormContext();
  const formState = methods?.formState ?? { isDirty: false };

  // 👇 This updates whenever any field changes (must be called unconditionally)
  useWatch();

  useEffect(() => {
    if (!methods || isEditMode) return;

    if (formState.isDirty) {
      window.onbeforeunload = () => true;
    } else {
      window.onbeforeunload = null;
    }

    return () => {
      window.onbeforeunload = null;
    };
  }, [methods, formState.isDirty, isEditMode]);

  if (!methods) return null;
  return null;
}
