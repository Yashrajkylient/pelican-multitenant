// components/icons/RevertDeleteIcon.tsx
import React from "react";
import { Trash2, RotateCcw } from "lucide-react";

export const RevertDeleteIcon = ({ className }: { className?: string }) => (
   <div className={`relative inline-flex items-center justify-center ${className}`}>
  {/* RotateCcw extra large */}
  <RotateCcw className="h-12 w-12 text-orange-500 scale-[2]" />
  {/* Trash slightly bigger so it feels enclosed */}
  <Trash2 className="absolute h-4 w-4 text-orange-500" />
</div>
);
