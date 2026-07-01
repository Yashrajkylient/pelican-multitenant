"use client";
import { motion, AnimatePresence } from "framer-motion";
import { XCircle, CheckCircle } from "lucide-react";
interface AlertModalProps {
  isOpen: boolean;
  type: "success" | "error";
  message: string;
  onClose: () => void;
}

export default function AlertModal({ isOpen, type, message, onClose }: AlertModalProps) {
  if (!isOpen) return null;

  const isSuccess = type === "success";
  const Icon = isSuccess ? CheckCircle : XCircle;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ duration: 0.2 }}
          className="bg-white dark:bg-gray-900 rounded-xl p-6 w-full max-w-md text-center shadow-2xl relative"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex justify-center mb-4">
            <Icon
              className={`h-12 w-12 ${
                isSuccess ? "text-green-500" : "text-red-500"
              }`}
            />
          </div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {isSuccess ? "Success" : "Error"}
          </h2>
          <p className="text-sm text-gray-700 dark:text-gray-300 mt-2">
            {message}
          </p>
          <button
            onClick={onClose}
            className={`mt-6 w-full py-2.5 rounded-md text-white font-medium ${
              isSuccess ? "bg-green-500 hover:bg-green-600" : "bg-red-500 hover:bg-red-600"
            } transition`}
          >
            Close
          </button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
