import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

import { Button } from "@/components/ui/button";
import { HTTP_CALL } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { InputWithTypeSelect } from "./InputWithSelect";
import type { ControllerRenderProps, FieldValues, UseFormReturn } from "react-hook-form";
import { VatDialog } from "./VatDialog";
import { toast } from "@/hooks/use-toast";
import { useCommonStore } from "@/store/commonStore";

type VatType = { id: number; vat_type?: string; value?: number };
type ItemCategory = { category: string; vat_types?: VatType[] };
type LineItemDraft = {
  id?: number;
  category?: string;
  item_name?: string;
  unit_cost?: string | number;
  markup?: string | number;
  markup_type?: string;
  vat_type_id?: number | null;
  line_item_logs?: Array<{ log_type?: string }>;
  [key: string]: unknown;
};
type SearchResult = {
  id: number | string;
  name: string;
  category?: string;
  unit_cost?: string | number;
  markup?: string | number;
  markup_type?: string;
  vat_type_id?: number | null;
};

type AddLineItemModalProps = {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  form: unknown;
  append: unknown;
  itemIndex: number;
  isNew: boolean;
  category: ItemCategory[];
  calculateLineItemTotals?: () => void;
  replace?: unknown;
  update?: unknown;
  tenantData?: { vat_number?: string } | null;
};

export const AddLineItemModal: React.FC<AddLineItemModalProps> = ({
  open,
  onOpenChange,
  form: _form,
  append,
  itemIndex,
  isNew,
  category,
  calculateLineItemTotals,
  replace,
  update,
  tenantData,
}) => {
  const form = _form as UseFormReturn<FieldValues>;
  const { tenant, fetchTenantData } = useCommonStore();
  const [backupValues, setBackupValues] = useState<LineItemDraft | null>(null);
  const lineItemExists = form.getValues(`line_items.${itemIndex}`) as LineItemDraft | undefined;
  const isBackendItem = Boolean(lineItemExists?.id);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [discount, setBackupDiscountValue] = useState<{
    discountValue?: unknown;
    discountName?: unknown;
    discountType?: unknown;
  } | null>(null);
  const [grant, setBackupGrantValue] = useState<{
    grantValue?: unknown;
    grantName?: unknown;
    grantType?: unknown;
  } | null>(null);
  const [showAddVat, setShowAddVat] = useState<boolean>(false);
  const [vatNumber, setVatNumber] = useState<string>(
    tenant ? tenant?.vat_number : tenantData?.vat_number || ""
  );
  const [isLoadingVat, setIsLoadingVat] = useState<boolean>(false);
  // Treat locally-added items as editable as long as they have content.
  // (Previously this depended on `backupValues`, which is only set after opening the modal,
  // causing "Edit" to behave like "Add" and wiping the form.)
  const hasLocalContent =
    !isBackendItem &&
    !!lineItemExists &&
    Object.keys(lineItemExists).length > 0 &&
    (String(lineItemExists.item_name ?? "").trim() ||
      String((lineItemExists as Record<string, unknown>)?.discount_name ?? "").trim() ||
      String((lineItemExists as Record<string, unknown>)?.grant_name ?? "").trim()) !== "";
  const isEditMode = isBackendItem || hasLocalContent;
  const deepClone = (obj: unknown) => JSON.parse(JSON.stringify(obj || {})) as unknown;
  const initKeyRef = useRef<string | null>(null);
  useEffect(() => {
    // Prevent re-running initialization work due to internal state updates.
    // We *do* want to re-run when `itemIndex` changes while open (edit -> add new).
    if (!open) {
      initKeyRef.current = null;
    }
    const nextKey = open ? `${itemIndex}-${isNew}-${isEditMode}` : null;
    if (open && initKeyRef.current === nextKey) return;

    if (open) {
      setBackupDiscountValue({
        discountValue: form.getValues("discount_value"),
        discountName: form.getValues("discount_name"),
        discountType: form.getValues("discount_type"),
      });
      setBackupGrantValue({
        grantValue: form.getValues("grant_value"),
        grantName: form.getValues("grant_name"),
        grantType: form.getValues("grant_type"),
      });
      const existing = form.getValues(`line_items.${itemIndex}`) as LineItemDraft;
      if (["Discount", "Grant"].includes(String(existing?.category ?? ""))) {
        setBackupValues({
          category: existing.category,
          discount_name: form.getValues("discount_name"),
          discount_type: form.getValues("discount_type"),
          discount_value: form.getValues("discount_value"),
          grant_name: form.getValues("grant_name"),
          grant_type: form.getValues("grant_type"),
          grant_value: form.getValues("grant_value"),
        });
      } else {
        setBackupValues(deepClone(existing) as LineItemDraft);
      }
      if (!isEditMode && !["Discount", "Grant"].includes(String(existing?.category ?? ""))) {
        form.unregister(`line_items.${itemIndex}`);
        // new line item placeholder
        setTimeout(() => {
          form.setValue(`line_items.${itemIndex}`, {
            item_name: "",
            category: "Material",
            quantity: "1",
            unit_cost: "0.00",
            vat_percentage: "20",
            markup: "0",
            markup_type: "percentage",
            vat_amount: "0.00",
            total: "0.00",
            subtotal: "0.00",
            markup_amount: "0.00",
            vat_type_id: null,
          });
        }, 10);
      } else if (["Discount", "Grant"].includes(String(existing.category ?? ""))) {
        // sync discount/grant root values into popup
        if (existing.category === "Discount") {
          form.setValue("discount_name", form.getValues("discount_name") || "");
          form.setValue("discount_type", form.getValues("discount_type") || "percentage");
          form.setValue("discount_value", form.getValues("discount_value")?.toString() || "0");
        }
        if (existing.category === "Grant") {
          form.setValue("grant_name", form.getValues("grant_name") || "");
          form.setValue("grant_type", form.getValues("grant_type") || "percentage");
          form.setValue("grant_value", form.getValues("grant_value")?.toString() || "0");
        }
      } else {
        setTimeout(() => {
          form.setValue(`line_items.${itemIndex}`, {
            item_name: existing?.item_name || "",
            category: existing?.category || "Material",
            quantity: existing?.quantity || "1",
            unit_cost: existing?.unit_cost || "0.00",
            markup: existing?.markup || "0",
            markup_type: existing?.markup_type || "percentage",
            vat_type_id: existing?.vat_type_id || null,
          });
        }, 50);
      }
    } else {
      // dialog closed — cleanup orphan items
      const existing = form.getValues(`line_items.${itemIndex}`) as LineItemDraft;
      if (!existing?.item_name) {
        if (existing.category === "Discount") {
          form.setValue("discount_name", "");
          form.setValue("discount_type", "percentage");
          form.setValue("discount_value", "0");
        }
        if (existing.category === "Grant") {
          form.setValue("grant_name", "");
          form.setValue("grant_type", "percentage");
          form.setValue("grant_value", "0");
        }
        form.unregister(`line_items.${itemIndex}`);
      }
      setBackupValues(null);
    }
    fetchTenantData();
    if (open) initKeyRef.current = nextKey;
  }, [open, form, itemIndex, isNew, isEditMode, backupValues, fetchTenantData]);

  const skipWatchRef = useRef(false);

  // Safe watcher for category changes — prevents loops and cancel updates
  useEffect(() => {
    if (!open) return; // only active when modal is open

    // Take an immutable snapshot of backup category on open
    const initialBackupCategory = backupValues?.category;
    const subscription = form.watch((value: unknown, { name }: { name?: string }) => {
      if (name !== `line_items.${itemIndex}.category`) return;
      if (skipWatchRef.current) return;

      const v = value as { line_items?: Array<{ category?: string }> } | null | undefined;
      const category = itemIndex !== null ? v?.line_items?.[itemIndex]?.category : undefined;
      const prevCategory = initialBackupCategory; // fixed snapshot — not reactive

      // prevent unnecessary loop
      if (prevCategory === category) return;

      skipWatchRef.current = true;
      try {
        const currentItems = (form.getValues("line_items") || []) as LineItemDraft[];
        if (category === "Discount") {
          // Check if discount or grant already exists
          const discountCount = currentItems?.filter(item => item?.category === "Discount")?.length;
          const current = form.getValues(`line_items.${itemIndex}.item_name`);
          if (discountCount > 1) {
            form.setValue(
              "discount_value",
              (discount as { discountValue?: unknown } | null)?.discountValue || "0.00"
            );
            form.setValue(
              "discount_name",
              (discount as { discountName?: unknown } | null)?.discountName || ""
            );
          }
          if (current) form.setValue("discount_name", current);
        } else if (category === "Grant") {
          const grantCount = currentItems?.filter(item => item?.category === "Grant")?.length;
          if (grantCount > 1) {
            form.setValue(
              "grant_value",
              (grant as { grantValue?: unknown } | null)?.grantValue || "0.00"
            );
            form.setValue("grant_name", (grant as { grantName?: unknown } | null)?.grantName || "");
          }
          const current = form.getValues(`line_items.${itemIndex}.item_name`);
          if (current) form.setValue("grant_name", current);
        } else {
          // switched away from Discount/Grant → reset related fields
          if (prevCategory === "Discount") {
            form.setValue("discount_name", "");
            form.setValue("discount_value", "0.00");
            form.setValue("discount_type", "percentage");
          }
          if (prevCategory === "Grant") {
            form.setValue("grant_name", "");
            form.setValue("grant_value", "0.00");
            form.setValue("grant_type", "percentage");
          }
        }
      } finally {
        // safely re-enable watcher
        setTimeout(() => {
          skipWatchRef.current = false;
        }, 0);
      }
    }) as { unsubscribe: () => void };

    // cleanup watcher
    return () => subscription.unsubscribe();
  }, [open, form, itemIndex, backupValues, discount, grant]);

  useEffect(() => {
    setVatNumber(tenant?.vat_number || "");
  }, [tenant]);

  const removeDuplicateLineItems = (items: LineItemDraft[]) => {
    const seen = new Set<string>();
    return items.filter(item => {
      const key = `${String(item.item_name ?? "")}-${String(item.category ?? "")}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const cleanupLineItems = () => {
    const items = ((form.getValues("line_items") || []) as LineItemDraft[]).filter(
      item => item?.category && Object.keys(item).length > 0
    );
    form.setValue("line_items", items, { shouldValidate: true });
  };

  const accountSetting = async (vat: string) => {
    setIsLoadingVat(true);
    const payload = {
      vat_number: vat,
    };

    try {
      await HTTP_CALL({
        url: "register/update-business-info",
        method: "PUT",
        body: payload,
      });
      setVatNumber(vat);
      toast({ title: "Success!", description: "Your details have been updated." });
      setIsLoadingVat(false);
      fetchTenantData();
    } catch (error: unknown) {
      setVatNumber("");
      setIsLoadingVat(false);
      const msg = (error as { message?: string } | null)?.message;
      toast({ variant: "destructive", title: "Update Failed", description: msg });
    } finally {
      setShowAddVat(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    if (!vatNumber) {
      setShowAddVat(true);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const prefix = `line_items.${itemIndex}`;
    const selectedCategory = form.getValues(`${prefix}.category`);
    const currentItems = (form.getValues("line_items") || []) as LineItemDraft[];
    // Check if discount or grant already exists
    const discountCount = currentItems?.filter(item => item?.category === "Discount")?.length;
    const grantCount = currentItems?.filter(item => item?.category === "Grant")?.length;

    const nonEmptyItems = currentItems.filter(
      i =>
        i && Object.keys(i).length > 0 && !["Discount", "Grant"].includes(String(i.category ?? ""))
    );
    if (selectedCategory === "Discount" && discountCount > 1 && !isEditMode) {
      form.setValue(
        "discount_value",
        (discount as { discountValue?: unknown } | null)?.discountValue || "0.00"
      );
      form.setValue(
        "discount_name",
        (discount as { discountName?: unknown } | null)?.discountName || ""
      );
      toast({
        description: "Discount is already added.",
        variant: "destructive",
      });
      return;
    }

    if (selectedCategory === "Grant" && grantCount > 1 && !isEditMode) {
      form.setValue(
        "grant_value",
        (grant as { grantValue?: unknown } | null)?.grantValue || "0.00"
      );
      form.setValue("grant_name", (grant as { grantName?: unknown } | null)?.grantName || "");
      toast({
        description: "Grant is already added.",
        variant: "destructive",
      });
      return;
    }
    if (["Discount", "Grant"].includes(selectedCategory) && nonEmptyItems.length === 0) {
      toast({
        description:
          "You must add at least one normal line item before adding a Discount or Grant.",
        variant: "destructive",
      });
      return;
    }
    let isValid = false;
    let values: unknown;
    if (selectedCategory === "Discount") {
      isValid = await form.trigger(["discount_name", "discount_type", "discount_value"]);
      values = form.getValues();
    } else if (selectedCategory === "Grant") {
      isValid = await form.trigger(["grant_name", "grant_type", "grant_value"]);
      values = form.getValues();
    } else {
      isValid = await form.trigger("line_items");
      values = form.getValues(prefix);
    }
    if (!isValid) return;
    // sanitize numeric values before saving
    const normalizeNumber = (value: unknown) => {
      if (value == null || value === "") return value;
      const num = Number(value);
      if (isNaN(num)) return "0";
      return num.toString();
    };
    if (selectedCategory === "Discount") {
      const v = values as Record<string, unknown>;
      form.setValue("discount_name", (v.discount_name as string) || "");
      form.setValue("discount_type", (v.discount_type as string) || "percentage");
      form.setValue("discount_value", (normalizeNumber(v.discount_value) as string) || "0.00");
      form.setValue(prefix, { category: "Discount" });
      // form.unregister(prefix);
      cleanupLineItems();
    } else if (selectedCategory === "Grant") {
      const v = values as Record<string, unknown>;
      form.setValue("grant_name", (v.grant_name as string) || "");
      form.setValue("grant_type", (v.grant_type as string) || "percentage");
      form.setValue("grant_value", (normalizeNumber(v.grant_value) as string) || "0.00");
      form.setValue(prefix, { category: "Grant" });
      // form.unregister(prefix);
      cleanupLineItems();
    } else {
      const v = values as Record<string, unknown>;
      if (!isNew) {
        if (v.markup) {
          v.markup = normalizeNumber(v.markup);
        }
        // EDIT CASE
        form.setValue(`line_items.${itemIndex}`, v);
        (update as ((index: number, value: unknown) => void) | undefined)?.(itemIndex, v);
      } else {
        (append as (value: unknown) => void)(v);
        // cleanup temp values
        form.unregister(prefix);
        let items = ((form.getValues("line_items") || []) as LineItemDraft[]).filter(
          item => item !== null && item !== undefined
        );
        items = removeDuplicateLineItems(items);
        form.setValue("line_items", items, { shouldValidate: true });
        (replace as ((value: unknown) => void) | undefined)?.(items);
      }
    }
    calculateLineItemTotals?.();
    onOpenChange?.(false);
  };

  const handleCancel = async () => {
    skipWatchRef.current = true;
    const prefix = `line_items.${itemIndex}`;
    const items = (form.getValues("line_items") || []).filter(Boolean);
    const currentCategory = form.getValues(`${prefix}.category`);
    const hasDiscountOrGrant = items.some(
      (item: LineItemDraft) => item?.category && ["Discount", "Grant"].includes(item.category)
    );
    if (
      ["Discount", "Grant"].includes(currentCategory) &&
      backupValues?.category !== currentCategory &&
      !hasDiscountOrGrant
    ) {
      form.setValue("discount_name", "");
      form.setValue("discount_type", "percentage");
      form.setValue("discount_value", "0");
      form.setValue("grant_name", "");
      form.setValue("grant_type", "percentage");
      form.setValue("grant_value", "0");
    }
    if (isNew) {
      // new item → remove temp
      form.unregister(prefix);
      form.clearErrors(`line_items.${itemIndex}`); // clear errors
      const items = (form.getValues("line_items") || []).filter(Boolean);
      form.setValue("line_items", items, { shouldValidate: true });
    } else if (backupValues) {
      // Edit case → restore previous snapshot
      if (backupValues.category === "Discount") {
        form.setValue("discount_name", backupValues.discount_name);
        form.setValue("discount_type", backupValues.discount_type);
        form.setValue("discount_value", backupValues.discount_value);
        form.setValue(prefix, { category: "Discount" }, { shouldValidate: true });
        form.clearErrors(["discount_name", "discount_type", "discount_value", prefix]);
      } else if (backupValues.category === "Grant") {
        form.setValue("grant_name", backupValues.grant_name);
        form.setValue("grant_type", backupValues.grant_type);
        form.setValue("grant_value", backupValues.grant_value);
        form.setValue(prefix, { category: "Grant" }, { shouldValidate: true });
        form.clearErrors(["grant_name", "grant_type", "grant_value", prefix]);
      } else {
        form.setValue(prefix, backupValues, { shouldValidate: true });
        form.clearErrors(prefix);
      }
      cleanupLineItems();
    } else {
      form.unregister(prefix);
      form.clearErrors(prefix);
      cleanupLineItems();
    }
    if (!backupValues || Object.keys(backupValues).length === 0) {
      if (form.getValues(`discount_name`)) {
        form.setValue("discount_name", discount?.discountName || "");
        form.setValue("discount_type", discount?.discountType || "percentage");
        form.setValue("discount_value", discount?.discountValue || "0");
      }
      if (form.getValues(`grant_name`)) {
        form.setValue("grant_name", grant?.grantName || "");
        form.setValue("grant_type", grant?.grantType || "percentage");
        form.setValue("grant_value", grant?.grantValue || "0");
      }
    }
    await form.trigger();
    skipWatchRef.current = false;
    onOpenChange?.(false);
  };

  const resetFormValues = useCallback(() => {
    if (
      isEditMode ||
      lineItemExists?.category === "Discount" ||
      lineItemExists?.category === "Grant"
    )
      return; // do not reset in edit mode
  }, [isEditMode, lineItemExists?.category]);

  const fetchSearchResults = useCallback(
    async (query: string) => {
      if (query.length < 3) {
        setSearchResults([]);
        return;
      }
      try {
        setIsSearching(true);
        // replace with your actual API call
        const response = await HTTP_CALL({
          url: `materials/search?q=${encodeURIComponent(query)}`,
          method: "GET",
        });
        setSearchResults(response.data || []);
        // if (response.data.length === 0) {
        //   resetFormValues();
        // }
      } catch (_error) {
        resetFormValues();
      } finally {
        setIsSearching(false);
      }
    },
    [resetFormValues]
  );

  // debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      if (searchQuery.length >= 3) fetchSearchResults(searchQuery);
      else {
        setSearchResults([]);
        // Case 2: user cleared or typed less than 3 chars → reset form
        if (searchQuery.trim() === "") resetFormValues();
      }
    }, 400); // wait 400ms after typing stops
    return () => clearTimeout(handler);
  }, [searchQuery, fetchSearchResults, resetFormValues]);

  const handleSelect = (item: string) => {
    const getResult = searchResults.find(res => res.name === item);
    form.setValue(`line_items.${itemIndex}`, {
      item_name: getResult?.name || item,
      category: getResult?.category || "Material",
      quantity: "1",
      unit_cost: getResult?.unit_cost?.toString() || "0.00",
      markup: getResult?.markup || "0.00",
      markup_type: getResult?.markup_type || "percentage",
      vat_type_id: getResult?.vat_type_id || null,
    });
  };

  const restoreDefaultOnBlur = (
    e: React.FocusEvent<HTMLInputElement>,
    field: ControllerRenderProps<FieldValues, string>,
    defaultValue: string
  ) => {
    if (!e.target.value || e.target.value.trim() === "") {
      field.onChange(defaultValue);
      delete e.target.dataset.cleared;
    }
  };

  const handleAutoClearOnFirstType = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: ControllerRenderProps<FieldValues, string>,
    form: UseFormReturn<FieldValues>
  ) => {
    const fieldName = field.name;
    const currentValue = String(e.target.value ?? "");
    const defaultValue = String(form.getValues(fieldName) ?? "");

    // If user is typing while default value still present → replace it fully
    if ((currentValue === defaultValue || !e.target.dataset.cleared) && !isEditMode) {
      field.onChange(currentValue.slice(-1));
      e.target.dataset.cleared = "true";
    } else {
      field.onChange(currentValue);
    }
  };

  return (
    <div>
      <div className="">
        <div className="font-semibold text-lg text-left">
          <h2>{isNew ? "Add" : "Edit"} Line Item</h2>
        </div>
        <div
          className="space-y-4"
          onClick={e => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <FormField
            control={form.control}
            name={
              form.watch(`line_items.${itemIndex}.category`) === "Discount"
                ? `discount_name`
                : form.watch(`line_items.${itemIndex}.category`) === "Grant"
                  ? `grant_name`
                  : `line_items.${itemIndex}.item_name`
            }
            render={({ field }) => (
              <FormItem className="flex-1 mt-3 relative">
                <FormLabel className="block text-start">
                  Item Name <span className="text-red-500">*</span>
                </FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input
                      placeholder="Search item name"
                      {...field}
                      value={field.value ?? ""}
                      onBlur={() => {
                        if (!searchResults.length && searchQuery.length >= 3) {
                          resetFormValues();
                        }
                      }}
                      onChange={e => {
                        const value = e.target.value;
                        field.onChange(e);
                        setSearchQuery(value);
                        // Reset only if input becomes empty OR user deletes below 3 chars after selecting
                        if (value.trim() === "") {
                          resetFormValues();
                        }
                      }}
                    />
                    {isSearching && (
                      <div className="absolute right-3 top-3 text-gray-400 text-sm">
                        Searching...
                      </div>
                    )}
                  </div>
                </FormControl>

                {/* Dropdown results */}
                {searchResults.length > 0 && (
                  <div className="absolute z-10 w-full bg-white border rounded-md shadow-md mt-1 max-h-48 overflow-auto">
                    {searchResults.map(result => (
                      <div
                        key={result.id}
                        className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm text-left"
                        onClick={() => {
                          field.onChange(result.name);
                          handleSelect(result.name);
                          setSearchResults([]);
                        }}
                      >
                        {result.name}
                      </div>
                    ))}
                  </div>
                )}
                <FormMessage className="block text-start" />
              </FormItem>
            )}
          />

          {/* Category */}
          <FormField
            control={form.control}
            name={`line_items.${itemIndex}.category`}
            render={({ field }) => (
              <FormItem className="flex-1 mt-3">
                <FormLabel className="block text-start">
                  Item Type <span className="text-red-500">*</span>
                </FormLabel>
                <FormControl>
                  <Select onValueChange={val => field.onChange(val)} value={field.value || ""}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>

                    <SelectContent>
                      {category.map(cat => {
                        // Derive initials (first letter or two)
                        const initials = cat.category
                          .split(" ")
                          .map((word: string) => word[0])
                          .join("")
                          .toUpperCase();

                        return (
                          <SelectItem key={cat.category} value={cat.category}>
                            <div className="flex items-center gap-2">
                              <div className="flex items-center justify-center h-6 w-6 rounded-md bg-orange-500 text-white text-sm font-semibold">
                                {initials}
                              </div>
                              <span className="text-gray-800">{cat.category}</span>
                            </div>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage className="block text-start" />
              </FormItem>
            )}
          />

          {/* Discount Form */}
          {form.watch(`line_items.${itemIndex}.category`) === "Discount" && (
            <>
              {/* Discount */}
              <InputWithTypeSelect
                field={form}
                valueField="discount_value"
                typeField="discount_type"
                label="Discount"
                isEditMode={isEditMode}
              />
            </>
          )}

          {/* Grant Form */}
          {form.watch(`line_items.${itemIndex}.category`) === "Grant" && (
            <InputWithTypeSelect
              field={form}
              valueField="grant_value"
              typeField="grant_type"
              label="Grant"
              isEditMode={isEditMode}
            />
          )}

          {/* Normal Items Form */}
          {!["Discount", "Grant"].includes(form.watch(`line_items.${itemIndex}.category`)) && (
            <>
              <div className="flex gap-3">
                <FormField
                  control={form.control}
                  name={`line_items.${itemIndex}.quantity`}
                  render={({ field }) => (
                    <FormItem className="flex-1 mt-3 ">
                      <FormLabel className="block text-start">
                        Quantity <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          {...field}
                          value={field.value ?? ""}
                          data-default={field.value} // store initial default
                          onChange={e => handleAutoClearOnFirstType(e, field, form)}
                          onBlur={e => restoreDefaultOnBlur(e, field, "1")}
                        />
                      </FormControl>
                      <FormMessage className="block text-start" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`line_items.${itemIndex}.unit_cost`}
                  render={({ field }) => (
                    <FormItem className="flex-1 mt-3">
                      <FormLabel className="block text-start">
                        Item Value <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          {...field}
                          onChange={e => handleAutoClearOnFirstType(e, field, form)}
                          onBlur={e => restoreDefaultOnBlur(e, field, "0.00")}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage className="block text-start" />
                    </FormItem>
                  )}
                />
              </div>
              {/* VAT Type */}
              <FormField
                control={form.control}
                name={`line_items.${itemIndex}.vat_type_id`}
                render={({ field }) => {
                  // find vat_types for currently selected category
                  const selectedCategory = form.watch(`line_items.${itemIndex}.category`);
                  // Hide both VAT + Markup if Grant
                  if (["Grant", "Discount"].includes(selectedCategory)) return <></>;
                  const vatOptions =
                    category.find(c => c.category === selectedCategory)?.vat_types || [];

                  return (
                    <FormItem className="flex-1 mt-3">
                      <FormLabel className="block text-start">
                        VAT <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <select
                          {...field}
                          value={field?.value || ""}
                          onChange={e => {
                            field.onChange(
                              e.target.value === "" ? undefined : Number(e.target.value)
                            );
                          }}
                          className=" prem
      w-full
      h-10
      rounded-md
      border border-gray-300
      bg-white
      px-3
      text-sm
      text-gray-700
      shadow-sm
      outline-none
      transition-all
      focus:border-indigo-500
      focus:ring-2
      focus:ring-indigo-200
      hover:border-gray-400
      disabled:cursor-not-allowed
      disabled:bg-gray-100
    "
                        >
                          <option value="">Select VAT</option>
                          {vatOptions.map(vat => (
                            <option key={vat.id} value={vat.id}>
                              {vat.vat_type}
                            </option>
                          ))}
                        </select>
                      </FormControl>

                      <FormMessage className="block text-start" />
                    </FormItem>
                  );
                }}
              />
              {!["Grant", "Discount"].includes(String((category as unknown) ?? "")) && (
                <InputWithTypeSelect
                  field={form}
                  valueField={`line_items.${itemIndex}.markup`}
                  typeField={`line_items.${itemIndex}.markup_type`}
                  label="Markup"
                  isEditMode={isEditMode}
                />
              )}
            </>
          )}

          <FormField
            control={form.control}
            name="line_items"
            render={() => (
              <FormItem>
                <FormMessage className="block text-start" />{" "}
                {/* "Only one discount item is allowed" */}
              </FormItem>
            )}
          />
          <div className="flex flex-col gap-2 pt-4 w-full">
            <Button
              disabled={isSearching}
              type="button"
              onClick={e => handleSave(e)}
              className="bg-orange-500 text-white"
            >
              {isNew ? "Add Line Item" : "Save Changes"}
            </Button>
            <Button type="button" variant="outline" onClick={handleCancel} className="w-full">
              Cancel
            </Button>
          </div>
        </div>
        {showAddVat && (
          <VatDialog
            open={showAddVat}
            onClose={() => setShowAddVat(false)}
            onAddVat={accountSetting}
            isLoading={isLoadingVat}
          />
        )}
      </div>
    </div>
  );
};
