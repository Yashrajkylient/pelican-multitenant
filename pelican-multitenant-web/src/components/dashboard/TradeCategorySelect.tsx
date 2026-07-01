"use client";

import { useState } from "react";
import {  PlusCircle, X, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
// MODIFIED: Interface to match API response
interface Category {
  id?: number;
  title: string;
  category_heading?: string;
}
interface TradeCategorySelectProps {
  masterCategories: Category[];
  selectedCategories: Category[];
  onChange: (categories: Category[]) => void;
}

export const TradeCategorySelect = ({
  masterCategories,
  selectedCategories,
  onChange,
}: TradeCategorySelectProps) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  // MODIFIED: Logic now uses `title` instead of `name`
  const handleSelect = (category: Category) => {
    const isSelected = selectedCategories.some(sc => sc.title === category.title);
    if (isSelected) {
      onChange(selectedCategories.filter(sc => sc.title !== category.title));
    } else {
      onChange([...selectedCategories, category]);
    }
    setSearch("");
  };

  const handleAddNew = () => {
    if (search && !selectedCategories.some(sc => sc.title.toLowerCase() === search.toLowerCase())) {
      onChange([...selectedCategories, { title: search }]);
    }
    setSearch("");
  };

  const handleRemove = (categoryTitle: string) => {
    onChange(selectedCategories.filter(sc => sc.title !== categoryTitle));
  };

  const filteredMasterCategories = masterCategories.filter(
    mc => !selectedCategories.some(sc => sc.title === mc.title)
  );

  // NEW: Function to group categories by their heading
  const groupCategories = (categories: Category[]) => {
    return categories.reduce((groups, category) => {
      const heading = category.category_heading || "Uncategorized";
      if (!groups[heading]) {
        groups[heading] = [];
      }
      groups[heading].push(category);
      return groups;
    }, {} as Record<string, Category[]>);
  };

  const groupedCategories = groupCategories(filteredMasterCategories);

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between h-auto min-h-10 bg-transparent hover:bg-transparent hover:text-current focus:ring-2 focus:ring-ring focus:ring-offset-2"
          >
            <div className="flex flex-wrap gap-1 flex-1">
              {selectedCategories.length > 0 ? (
                selectedCategories.map((cat, index) => (
                  <Badge
                    key={cat.id ? `cat-${cat.id}` : `new-${cat.title}-${index}`}
                    className="gap-1 bg-[#C4D3F2] text-[#302F37] hover:bg-[#C4D3F2] focus:bg-[#C4D3F2] active:bg-[#C4D3F2] whitespace-normal h-auto break-all  text-left"
                  >
                    {cat.title}
                    <span
                      role="button"
                      tabIndex={0}
                      onKeyDown={e => {
                        if (e.key === "Enter" || e.key === " ") handleRemove(cat.title);
                      }}
                      onClick={e => {
                        e.stopPropagation();
                        handleRemove(cat.title);
                      }}
                      className="rounded-full hover:bg-muted-foreground/20"
                    >
                      <X className="h-3 w-3" />
                    </span>
                  </Badge>
                ))
              ) : (
                <span className="text-muted-foreground">Select categories...</span>
              )}
            </div>
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent 
          className="w-[--radix-popover-trigger-width] p-0" 
          align="start" 
          side="bottom"
          sideOffset={4}
          avoidCollisions={true}
          collisionPadding={8}
        >
          <Command>
            <CommandInput
              placeholder="Search or add new..."
              value={search}
              onValueChange={setSearch}
            />
            <CommandList className="max-h-[300px]">
              <Button variant="ghost" className="w-full justify-center bg-[#C4D3F2] rounded-[0px]" onClick={handleAddNew}>
                 <PlusCircle className="mr-2 h-4 w-4" />
                 {search.length > 0 ? search : "Add New Category"}
              </Button>

              {/* MODIFIED: Render logic to handle groups */}
              {Object.entries(groupedCategories).map(([heading, categories]) => (
                <CommandGroup key={heading} heading={heading}>
                  {categories.map((category, index) => (
                    <CommandItem
                      key={category.id ? `opt-${category.id}` : `opt-${category.title}-${index}`}
                      value={category.title}
                      onSelect={() => handleSelect(category)}
                    >
                      {category.title}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
};
