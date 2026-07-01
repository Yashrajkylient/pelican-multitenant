export type ConfirmModalState = {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText: string;
  variant?: "destructive" | "default";
  onConfirm: () => void | Promise<void>;
};
