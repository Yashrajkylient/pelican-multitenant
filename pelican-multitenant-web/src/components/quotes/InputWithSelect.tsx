import { FormField, FormItem, FormLabel, FormMessage } from "../ui/form";
import { Input } from "../ui/input";
import { useSettingsStore } from "@/store/useSettingsStore";
import type { FieldValues, UseFormReturn } from "react-hook-form";

export const InputWithTypeSelect = ({
  field,
  typeField,
  valueField,
  label,
  isEditMode,
}: {
  field: UseFormReturn<FieldValues>;
  typeField: string;
  valueField: string;
  label: string;
  isEditMode?: boolean;
}) => {
  const currencySymbol = useSettingsStore(state => state.currencySymbol);

  return (
    <FormField
      control={field.control}
      name={valueField}
      render={({ field: innerField }) => (
        <FormItem className="flex-1 mt-3">
          <FormLabel className="block text-start">{label}</FormLabel>

          <div className="flex border rounded overflow-hidden items-center">
            <FormField
              control={field.control}
              name={typeField}
              render={({ field: typeInner }) => {
                const showMinus =
                  (label === "Discount" || label === "Grant") && typeInner.value === "fixed";

                return (
                  <>
                    {showMinus && <span className="px-2 text-gray-500 select-none">−</span>}

                    <Input
                      type="number"
                      step="0.01"
                      value={innerField.value ?? ""}
                      onChange={e => {
                        const fieldName = valueField;
                        const currentValue = String(e.target.value ?? "");
                        const defaultValue = String(field.getValues(fieldName) ?? "");

                        if (
                          (currentValue === defaultValue || !e.target.dataset.cleared) &&
                          !isEditMode
                        ) {
                          innerField.onChange(currentValue.slice(-1));
                          e.target.dataset.cleared = "true";
                        } else {
                          innerField.onChange(currentValue);
                        }
                      }}
                      onBlur={e => {
                        if (!e.target.value || e.target.value.trim() === "") {
                          innerField.onChange("0");
                          delete e.target.dataset.cleared;
                        }
                      }}
                      className="flex-1 border-0 focus:ring-0"
                    />

                    <select
                      {...typeInner}
                      value={typeInner.value || "percentage"}
                      className="border-l outline-none bg-gray-50 text-sm text-gray-700 px-2 h-[38px] focus:ring-0"
                    >
                      <option value="percentage">%</option>
                      <option value="fixed">{currencySymbol}</option>
                    </select>
                  </>
                );
              }}
            />
          </div>

          <FormMessage className="block text-start" />
        </FormItem>
      )}
    />
  );
};
