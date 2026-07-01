import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useCommonStore } from "@/store/commonStore";

const CheckCircleIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    className="h-5 w-5 text-green-500"
    viewBox="0 0 20 20"
    fill="currentColor"
  >
    <path
      fillRule="evenodd"
      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
      clipRule="evenodd"
    />
  </svg>
);

const CircleIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="10" cy="10" r="9.5" fill="#C4D3F2" stroke="#C4D3F2" />
  </svg>
);

interface WelcomePopupProps {
  isOpen: boolean;
  onClose: (open: boolean) => void;
  onFinishSetup: () => void;
  onTakeTour: () => void;
  data: {
    company_name?: string;
    vat_number?: string;
    trade_categories?: { name: string }[];
    registered_address?: string;
    registeredAddressStructured?: unknown;
    logo_url?: string;
  };
}

export const WelcomePopup = ({
  isOpen,
  onClose,
  onFinishSetup,
  onTakeTour,
  data,
}: WelcomePopupProps) => {
  const { tenant } = useCommonStore();

  const checklist = [
    {
      label: "Company Details",
      complete: !!data.company_name && !!data.vat_number && !!data.trade_categories?.[0]?.name,
    },
    {
      label: "Registered Address",
      complete: !!data.registered_address || !!data.registeredAddressStructured,
    },
    { label: "Company Branding", complete: !!data.logo_url },
  ];

  const setupComplete = checklist.every(item => item.complete);
  const showTour = tenant?.isTourDataAvailable;

  if (setupComplete && showTour) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md p-6 modal-design">
        <DialogHeader className="text-center space-y-2">
          <DialogTitle className="text-2xl font-bold text-center">Welcome to Pelican!</DialogTitle>
          <DialogDescription className="text-center text-[#4A4950]">
            What&apos;s next?
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-4">
          {/* 🔹 Setup Section */}
          {!setupComplete && (
            <div className="border rounded-lg p-4 space-y-4 bg-[#F7F9FD]">
              <div className="text-left">
                <h3 className="font-semibold text-gray-800">Add Additional Details</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Complete your account setup so that we can offer you the most catered experience.
                </p>
              </div>
              <ul className="space-y-2.5">
                {checklist.map((item, index) => (
                  <li
                    key={index}
                    className="flex items-center space-x-3 text-sm font-medium text-[#302F37] italic"
                  >
                    {item.complete ? <CheckCircleIcon /> : <CircleIcon />}
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
              <Button
                onClick={onFinishSetup}
                className="w-full bg-orange-500 hover:bg-orange-600 text-white"
              >
                Finish Account Setup
              </Button>
            </div>
          )}

          {/* 🔹 Tour Section */}
          {!showTour && (
            <div className="border rounded-lg p-4 space-y-4 bg-[#F7F9FD]">
              <div className="text-left">
                <h3 className="font-semibold text-gray-800">Take the Tour</h3>
                <p className="text-sm text-gray-500 mt-1">
                  We&apos;ll take you on a brief tour of the app and show you how it all works - you
                  can skip or back out at any time!
                </p>
              </div>
              <Button
                onClick={onTakeTour}
                className="w-full bg-orange-500 hover:bg-orange-600 text-white"
              >
                Let&apos;s go!
              </Button>
            </div>
          )}
        </div>

        <Button
          onClick={() => onClose(false)}
          className="w-full mt-2 bg-[#C4D3F2] text-[#302F37] hover:bg-[#C4D3F2]"
        >
          {(setupComplete && !showTour) || (!setupComplete && showTour) ? "Close" : "Skip for Now"}
        </Button>
      </DialogContent>
    </Dialog>
  );
};
