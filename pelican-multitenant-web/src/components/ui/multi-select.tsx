"use client"

import * as React from "react"
import { ChevronDown, Loader2, X, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Input } from "@/components/ui/input"

type MultiSelectOption = {
    value: string | number
    label: string
}

type MultiSelectProps = {
    options: MultiSelectOption[]
    value?: (string | number)[]
    onChange: (values: (string | number)[]) => void
    placeholder?: string
    isLoading?: boolean
    disabled?: boolean
    emptyMessage?: string
    enableSearch?: boolean
}

export const MultiSelect = ({
    options,
    value = [],
    onChange,
    placeholder,
    isLoading,
    disabled = false,
    emptyMessage = "No data available",
    enableSearch = false,
}: MultiSelectProps) => {
    const [open, setOpen] = React.useState(false)
    const [searchQuery, setSearchQuery] = React.useState("")

    const toggleValue = (val: string | number) => {
        if (value.includes(val)) {
            onChange(value.filter((v) => v !== val))
        } else {
            onChange([...value, val])
        }
    }

    const filteredOptions = React.useMemo(() => {
        if (!searchQuery) return options
        return options.filter((option) =>
            option.label.toLowerCase().includes(searchQuery.toLowerCase())
        )
    }, [options, searchQuery])

    return (
        <Popover open={disabled ? false : open} onOpenChange={disabled ? undefined : setOpen}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    disabled={disabled}
                    className={cn(
                        "flex h-auto min-h-[40px] w-full flex-wrap items-center justify-start rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                        value.length > 0 ? "text-black" : "text-muted-foreground"
                    )}
                >
                    <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto flex-1">
                        {value.length === 0 ? (
                            <span className="text-muted-foreground">{placeholder}</span>
                        ) : (
                            <>
                                {value
                                    .slice(0, 3)
                                    .map((v) => {
                                        const label = options.find((o) => o.value === v)?.label
                                        if (!label) return null

                                        return (
                                            <span
                                                key={v}
                                                className="flex items-center gap-1 rounded bg-accent px-1.5 py-0.5 text-xs"
                                            >
                                                {label}
                                                <X
                                                    className="h-3 w-3 cursor-pointer"
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        toggleValue(v)
                                                    }}
                                                />
                                            </span>
                                        )
                                    })}

                                {value.length > 3 && (
                                    <span className="flex items-center rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                                        +{value.length - 3} more
                                    </span>
                                )}
                            </>
                        )}
                    </div>
                    <div className="ml-2 flex-shrink-0">
                        {isLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin opacity-50" />
                        ) : (
                            <ChevronDown className="h-4 w-4 opacity-50" />
                        )}
                    </div>
                </button>
            </PopoverTrigger>

            <PopoverContent
                className="w-[--radix-popover-trigger-width] p-0"
                hidden={disabled}
                onOpenAutoFocus={(e) => e.preventDefault()}
            >
                {enableSearch && (
                    <div className="border-b px-3 py-2">
                        <div className="relative">
                            <Input
                                type="text"
                                placeholder="Search..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="h-8 pl-8 pr-3 text-sm"
                                onClick={(e) => e.stopPropagation()}
                                onKeyDown={(e) => e.stopPropagation()}
                            />
                            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        </div>
                    </div>
                )}
                <div className="max-h-60 overflow-auto">
                    {filteredOptions.length === 0 ? (
                        <div className="p-2 text-sm text-gray-400">{emptyMessage}</div>
                    ) : (
                        filteredOptions.map((option) => {
                            const isSelected = value.includes(option.value)
                            return (
                                <div
                                    key={option.value.toString()}
                                    className={cn(
                                        "relative flex cursor-pointer select-none items-center",
                                        "py-1.5 px-3 text-sm m-1 rounded transition-colors",
                                        isSelected
                                            ? "bg-accent text-accent-foreground font-medium border border-accent"
                                            : "hover:bg-accent hover:text-foreground",
                                        isSelected && "hover:bg-accent/80"
                                    )}
                                    onClick={() => toggleValue(option.value)}
                                >
                                    {option.label}
                                </div>
                            )
                        })
                    )}
                </div>
            </PopoverContent>
        </Popover>
    )
}