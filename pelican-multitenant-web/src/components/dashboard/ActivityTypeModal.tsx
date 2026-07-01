"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChevronRight } from "lucide-react";
interface ActivityTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectType: (type: "project" | "visit" | "task") => void;
  showProject?: boolean;
}

export default function ActivityTypeModal({ isOpen, onClose, onSelectType, showProject = true }: ActivityTypeModalProps) {
  const OptionButton = ({
    children,
    onClick,
  }: {
    children: React.ReactNode;
    onClick: () => void;
  }) => (
    <div
      className="bg-[#F7F9FD] text-xs sm:text-sm p-3 sm:p-4 rounded-md cursor-pointer 
                   hover:bg-[#E5E8FB] transition-colors duration-200 
                   flex justify-between items-center gap-2"
      onClick={onClick}
    >
      <span className="break-words flex-1">{children}</span>
      <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-gray-500 flex-shrink-0" />
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md w-[calc(100vw-2rem)] sm:w-full p-4 sm:p-6 rounded-lg sm:rounded-sm bg-white">
        <DialogHeader className="px-0">
          <DialogTitle className="text-[1.6rem] sm:text-lg font-semibold text-center">
            Add new activity
          </DialogTitle>
        </DialogHeader>

        <div className="py-3 sm:py-4 flex flex-col gap-2 sm:gap-3 activity-list">
          {showProject && (
            <OptionButton onClick={() => onSelectType("project")}>
              Project
            </OptionButton>
          )}
          <OptionButton onClick={() => onSelectType("visit")}>
            Visit
          </OptionButton>
          <OptionButton onClick={() => onSelectType("task")}>
            Task
          </OptionButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
