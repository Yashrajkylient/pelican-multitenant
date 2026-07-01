import {
  Briefcase,
  Building,
  Building2,
  Globe,
  Home,
  MapPin,
  MapPinHouse,
  Minus,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UseFormReturn, useFieldArray } from "react-hook-form";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useCommonStore } from "@/store/commonStore";
// import { getAllCustomerAddresses } from "@/services/customerService";
import type { CustomerFormValues } from "@/schemas/customerValidation";

type LookupSuggestion = { url: string; address?: string };

interface AddressSectionProps {
  form: UseFormReturn<CustomerFormValues>;
}

const ADDRESS_ICONS = {
  primary: <MapPinHouse className="h-5 w-5 text-[#6963FF]" />,
  billing: <Briefcase className="h-5 w-5 text-[#6963FF]" />,
  workplace: <Building className="h-5 w-5 text-[#6963FF]" />,
  home: <Home className="h-5 w-5 text-[#6963FF]" />,
  temporary: <MapPin className="h-5 w-5 text-[#6963FF]" />,
  site_location: <MapPin className="h-5 w-5 text-[#6963FF]" />,
  shipping: <Globe className="h-5 w-5 text-[#6963FF]" />,
  legal_registered: <Building className="h-5 w-5 text-[#6963FF]" />,
  head_office: <Building2 className="h-5 w-5 text-[#6963FF]" />,
  branch_office: <Building2 className="h-5 w-5 text-[#6963FF]" />,
  other: <MapPin className="h-5 w-5 text-[#6963FF]" />,
};

const addressTypeLabels = {
  primary: "Primary Address",
  billing: "Billing Address",
  workplace: "Workplace Address",
  home: "Home Address",
  temporary: "Temporary Address",
  site_location: "Site Location Address",
  shipping: "Shipping Address",
  legal_registered: "Legal Registered Address",
  head_office: "Head Office Address",
  branch_office: "Branch Office Address",
  other: "Other Address",
};

export default function AddressSection({ form }: AddressSectionProps) {
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "customerAddresses",
  });

  const customerAddresses = form.watch("customerAddresses");

  const { fetchLookupAddress, fetchAddressDetails } = useCommonStore();

  const [lookupResults, setLookupResults] = useState<Record<number, LookupSuggestion[]>>({});
  const [loadingLookup, setLoadingLookup] = useState<Record<number, boolean>>({});

  // type CustomerAddressOption = {
  //   id: number;
  //   project_id?: number;
  //   address_type?: string;
  //   postcode?: string;
  //   postal_code?: string;
  //   address_line1?: string;
  //   address_line2?: string;
  //   city?: string;
  //   state?: string;
  //   county?: string;
  //   country?: string;
  //   is_default?: boolean;
  // };

  // const [allCustomerAddresses, setAllCustomerAddresses] = useState<CustomerAddressOption[]>([]);
  // const [loadingAllCustomerAddresses, setLoadingAllCustomerAddresses] = useState(false);

  const suggestionRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // useEffect(() => {
  //   const fetchAllAddresses = async () => {
  //     try {
  //       setLoadingAllCustomerAddresses(true);
  //       const res = await getAllCustomerAddresses();
  //       setAllCustomerAddresses(res?.data || []);
  //     } catch (error) {
  //     } finally {
  //       setLoadingAllCustomerAddresses(false);
  //     }
  //   };

  //   fetchAllAddresses();
  // }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      Object.entries(suggestionRefs.current).forEach(([idx, el]) => {
        if (el && !el.contains(event.target as Node)) {
          setLookupResults(prev => ({ ...prev, [Number(idx)]: [] }));
        }
      });
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleLookup = async (index: number, postcode: string) => {
    if (!postcode) return;
    setLoadingLookup(prev => ({ ...prev, [index]: true }));
    try {
      const res = await fetchLookupAddress(postcode);
      const suggestions = res.suggestions || [];

      // Clear validation errors for this field
      form.clearErrors(`customerAddresses.${index}.postal_code`);
      setLookupResults(prev => ({ ...prev, [index]: suggestions }));

      // Show toast if no suggestions found
      if (suggestions.length === 0) {
        toast({
          title: "No results",
          description: "No addresses found for this postcode",
          variant: "destructive",
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong";

      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
      setLookupResults(prev => ({ ...prev, [index]: [] }));
    } finally {
      setLoadingLookup(prev => ({ ...prev, [index]: false }));
    }
  };

  const handleSelectSuggestion = async (index: number, url: string) => {
    try {
      const res = await fetchAddressDetails(url);
      const addr = res.address;
      form.setValue(`customerAddresses.${index}.line1`, addr.line1 || "");
      form.setValue(`customerAddresses.${index}.line2`, addr.line2 || "");
      form.setValue(`customerAddresses.${index}.city`, addr.town || "");
      form.setValue(`customerAddresses.${index}.state`, addr.county || "");
      form.setValue(`customerAddresses.${index}.country`, addr.country || "United Kingdom");
      form.setValue(`customerAddresses.${index}.postal_code`, addr.postcode || "");
      setLookupResults(prev => ({ ...prev, [index]: [] }));
    } catch (error) {}
  };

  // Ensure at least one default address exists with primary type
  useEffect(() => {
    const values = form.getValues("customerAddresses");
    if (!values || values.length === 0) {
      append({
        address_type: "primary",
        line1: "",
        line2: "",
        city: "",
        postal_code: "",
        state: "",
        country: "United Kingdom",
        is_default: true,
      });
    } else if (values.length > 0 && (!values[0]?.address_type || values[0]?.address_type === "")) {
      // If first address exists but has empty address_type, set it to primary
      form.setValue("customerAddresses.0.address_type", "primary", { shouldDirty: false });
    }
  }, [append, form]);

  const addAddress = () => {
    if (fields.length >= 10) {
      toast({
        title: "Maximum addresses reached",
        description: "You can only add up to 10 addresses.",
        variant: "destructive",
      });
      return;
    }

    // First address always defaults to "primary"
    if (fields.length === 0) {
      append({
        address_type: "primary",
        line1: "",
        line2: "",
        city: "",
        postal_code: "",
        state: "",
        country: "United Kingdom",
        is_default: true,
      });
      return;
    }

    // Second and subsequent addresses - no default selection
    append({
      address_type: "",
      line1: "",
      line2: "",
      city: "",
      postal_code: "",
      state: "",
      country: "United Kingdom",
      is_default: false,
    });
  };

  const removeAddress = (index: number) => {
    if (fields.length > 1) {
      remove(index);
    }
  };

  // Set selected address as default
  const setAsDefault = (index: number) => {
    const updated = customerAddresses.map((addr, i: number) => ({
      ...addr,
      is_default: i === index,
    }));
    form.setValue("customerAddresses", updated, { shouldDirty: true, shouldValidate: true });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-[#6963FF]" />
          <h3 className="text-lg font-semibold">Addresses</h3>
        </div>
        <Button
          type="button"
          variant="link"
          size="sm"
          onClick={addAddress}
          className="flex items-center gap-2 text-[#242424]"
        >
          + Add Address
        </Button>
      </div>

      <div className="space-y-4">
        {fields.map((field, index) => {
          const addressType = customerAddresses?.[index]?.address_type;
          const Icon = ADDRESS_ICONS[addressType as keyof typeof ADDRESS_ICONS];
          const isDefault = customerAddresses?.[index]?.is_default;

          return (
            <Card key={field.id} className="relative">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {Icon}
                    <h4 className="text-md font-semibold flex items-center gap-2">
                      {addressTypeLabels[addressType as keyof typeof addressTypeLabels] ? (
                        addressTypeLabels[addressType as keyof typeof addressTypeLabels]
                      ) : (
                        <>
                          <Home className="h-5 w-5 text-[#6963FF]" /> Address
                        </>
                      )}
                    </h4>
                    <Button
                      type="button"
                      variant={isDefault ? "default" : "outline"}
                      size="sm"
                      onClick={() => setAsDefault(index)}
                      className={`px-3 py-1 h-6 text-xs font-medium rounded-md ${
                        isDefault
                          ? "bg-[#4F46E5] text-white hover:bg-[#4F46E5]"
                          : "bg-gray-100 text-[#4F46E5] hover:bg-[#4F46E5] hover:text-white"
                      }`}
                    >
                      {isDefault ? "Default" : "Set as Default"}
                    </Button>
                  </div>
                  <div className="flex items-center gap-2">
                    {fields.length > 1 && index > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeAddress(index)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Select From Customer Address — disabled for customer module */}

                {/* Address Type */}
                <FormField
                  control={form.control}
                  name={`customerAddresses.${index}.address_type`}
                  render={({ field }) => {
                    // Get all address types used by other addresses (excluding current)
                    const usedTypes =
                      customerAddresses
                        ?.map((addr, i: number) => (i !== index ? addr?.address_type : null))
                        .filter((type: string | null) => type !== null && type !== "") || [];

                    // Filter out used types, but always include the current address's type
                    const availableTypes = Object.entries(addressTypeLabels).filter(
                      ([key]) => !usedTypes.includes(key) || key === field.value
                    );

                    return (
                      <FormItem>
                        <FormLabel>
                          Address Type <span className="text-red-500">*</span>
                        </FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ""}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select address type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {availableTypes.map(([key, label]) => (
                              <SelectItem key={key} value={key}>
                                {label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                {/* Postal Code */}
                <FormField
                  control={form.control}
                  name={`customerAddresses.${index}.postal_code`}
                  render={({ field, fieldState }) => (
                    <FormItem className="relative mb-0">
                      <FormLabel className="mb-0">
                        Postcode <span className="text-red-500">*</span>
                      </FormLabel>
                      <div className="flex space-x-2">
                        <FormControl className="flex-1">
                          <Input placeholder="e.g., BL1 3AD" {...field} />
                        </FormControl>
                        <Button
                          type="button"
                          className="bg-orange-500 hover:bg-orange-600 text-white"
                          onClick={() => handleLookup(index, field.value)}
                          loading={loadingLookup[index]}
                          disabled={
                            loadingLookup[index] || !!fieldState.error || !field.value?.trim()
                          }
                        >
                          Lookup
                        </Button>
                      </div>

                      {/* Suggestions or message */}
                      {lookupResults[index]?.length > 0 && (
                        <div
                          ref={el => {
                            suggestionRefs.current[index] = el;
                          }}
                          className="absolute top-full left-0 z-50 w-full max-h-60 overflow-auto rounded-md bo
                                     rder bg-popover text-popover-foreground shadow-md"
                        >
                          {lookupResults[index].map(sugg => (
                            <div
                              key={sugg.url}
                              onMouseDown={() => handleSelectSuggestion(index, sugg.url)}
                              className={cn(
                                "relative flex cursor-pointer select-none items-center py-2 pl-8 pr-8 text-sm rounded-md w-full",
                                "hover:bg-accent hover:text-accent-foreground"
                              )}
                              onClick={() => handleSelectSuggestion(index, sugg.url)}
                            >
                              <span className="truncate">{sugg.address}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <FormMessage className="mt-0" />
                    </FormItem>
                  )}
                />

                {/* Address Lines */}
                <FormField
                  control={form.control}
                  name={`customerAddresses.${index}.line1`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Address Line 1 <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. 123 High Street" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name={`customerAddresses.${index}.line2`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Address Line 2</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Flat 2B, Unit 5" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name={`customerAddresses.${index}.city`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        City <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. London" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name={`customerAddresses.${index}.country`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Country <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="United Kingdom" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
