"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { HTTP_CALL } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { useCommonStore } from "@/store/commonStore";
// Define the structure of a tour object
interface Tour {
  id: number;
  title: string;
  description: string;
  status: boolean;
}

interface TourPopupProps {
  isOpen: boolean;
  onClose: () => void;
}

type MasterTour = { id: number; title: string; description: string };
type TenantTour = { tour_id: number; status: boolean };

export const TourPopup = ({ isOpen, onClose }: TourPopupProps) => {
  const [tours, setTours] = useState<Tour[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { fetchTenantData } = useCommonStore();

  // Fetch all tour data when the popup opens
  useEffect(() => {
    if (isOpen) {
      const fetchTourData = async () => {
        setIsLoading(true);
        try {
          const [masterToursRes, tenantToursRes] = await Promise.all([
            HTTP_CALL({ url: "/masters/tours", method: "GET" }),
            HTTP_CALL({ url: "/register/get-tenant-tours", method: "GET" }),
          ]);

          const masterTours = (masterToursRes?.data ?? []) as MasterTour[];
          const tenantTours = (tenantToursRes?.data ?? []) as TenantTour[];

          const mergedTours: Tour[] = masterTours.map(masterTour => {
            const tenantTour = tenantTours.find(tt => tt.tour_id === masterTour.id);
            return {
              id: masterTour.id,
              title: masterTour.title,
              description: masterTour.description,
              status: tenantTour ? tenantTour.status : false,
            };
          });

          setTours(mergedTours);
        } catch (error) {
          toast({
            variant: "destructive",
            title: "Error",
            description: "Could not load tour information.",
          });
        } finally {
          setIsLoading(false);
        }
      };

      fetchTourData();
    }
  }, [isOpen]);

  // Handle toggling a checkbox
  const handleTourToggle = (tourId: number) => {
    setTours(currentTours =>
      currentTours.map(tour => (tour.id === tourId ? { ...tour, status: !tour.status } : tour))
    );
  };

  // Handle updating the user's tour preferences
  const handleUpdateTours = async () => {
    const payload = {
      tours: tours.map(tour => ({
        tour_id: tour.id,
        status: tour.status,
      })),
    };
    setIsSubmitting(true);
    try {
      await HTTP_CALL({
        url: "/register/update-tenant-tour",
        method: "PUT",
        body: payload,
      });
      toast({
        title: "Preferences Saved",
        description: "Your tour settings have been updated.",
      });
      setIsSubmitting(false);
      fetchTenantData();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not save your tour preferences.",
      });
      setIsSubmitting(false);
    }
  };

  // Handle the "Launch Tour" button click
  const handleLaunchTour = async () => {
    await handleUpdateTours();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md p-6 gap-3 rounded-md take-tour-dialog">
        <DialogHeader className="text-center space-y-2">
          <DialogTitle className="text-2xl font-bold text-center">Take the Tour</DialogTitle>
          <DialogDescription className="text-center">
            What would you like to walk through?
          </DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <div className="py-8 text-center">Loading tours...</div>
        ) : (
          <div className="space-y-3 pt-4">
            {tours.map(item => (
              // MODIFIED: Changed div to a label to make the whole card clickable
              <label
                key={item.id}
                htmlFor={`tour-${item.id}`}
                // MODIFIED: Added conditional classes for selected/unselected state
                className={`flex items-center space-x-3 border rounded-lg p-3 transition-colors cursor-pointer ${
                  item.status
                    ? "border-blue-300 bg-blue-50/50 "
                    : "border-[#C4D3F2] bg-[#F7F9FD] hover:bg-gray-50"
                }`}
              >
                <Checkbox
                  id={`tour-${item.id}`}
                  checked={item.status}
                  onCheckedChange={() => handleTourToggle(item.id)}
                  className="mt-1 h-5 w-5 border-[#100E42] bg-white data-[state=checked]:bg-[#E5FFF0] data-[state=checked]:border-[#00A946]"
                />
                <div className="grid gap-0.5 leading-none">
                  <span className="font-semibold text-gray-800">{item.title}</span>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                </div>
              </label>
            ))}
          </div>
        )}
        <div className="flex flex-col space-y-2 pt-4">
          {/* MODIFIED: Added classes for orange button color */}
          <Button
            onClick={handleLaunchTour}
            disabled={isLoading || isSubmitting}
            className="bg-orange-500 text-base hover:bg-orange-600 text-white"
          >
            {isSubmitting ? "Saving" : "Launch Tour"}
          </Button>
          {/* MODIFIED: Changed variant to 'secondary' for light gray background */}
          <Button
            onClick={onClose}
            className="w-full mt-2 bg-[#C4D3F2] text-[#302F37] hover:bg-[#C4D3F2] text-base focus:bg-[#C4D3F2] active:bg-[#C4D3F2]"
          >
            Skip for Now
          </Button>
        </div>
        <p className="text-base text-left text-[#7B7986] pt-2">
          You can choose a custom Tour at any time from the side navigation.
        </p>
      </DialogContent>
    </Dialog>
  );
};
