import { CalendarDays, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import React, { useEffect, useMemo, useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  addMonths,
  eachDayOfInterval,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isWithinInterval,
  parseISO,
  setMonth,
  setYear,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { enGB } from "date-fns/locale";

const WEEK_STARTS_ON = 1;
export type DiaryViewMode = "daily" | "weekly" | "monthly";
const PRIMARY_COLOR = "#FF7A1A";
const DARK_BLUE = "#1D2B87";
const LIGHT_BLUE = "#E0E4FF";

interface EventEntry {
  start: string;
  end?: string;
  title: string;
}

interface DateSelectorProps {
  viewMode: DiaryViewMode;
  onViewModeChange: (mode: DiaryViewMode) => void;
  selectedDate: Date;
  onDateChange: (date: Date) => void;
  events?: EventEntry[];
  label: string;
  isLoading: boolean;
}

interface EventDateRange {
  start: Date;
  end: Date;
}

const useNormalizedEventDates = (events: EventEntry[]): EventDateRange[] => {
  return useMemo(
    () =>
      events
        .map(e => {
          try {
            const startDate = parseISO(e.start);
            const start = startOfDay(startDate);

            // Use end date if available, otherwise use start date (same day event)
            let end: Date;
            if (e.end) {
              const endDate = parseISO(e.end);
              end = startOfDay(endDate);
            } else {
              // If no end date, treat as single day event
              end = start;
            }

            return { start, end };
          } catch (error) {
            return null;
          }
        })
        .filter((range): range is EventDateRange => range !== null),
    [events]
  );
};

interface MonthYearPickerProps {
  pickerDate: Date;
  selectedDate: Date;
  onYearChangeInternal: (date: Date) => void;
  onDateChange: (date: Date, closePopover?: boolean, shouldKeepGlobalPickerOpen?: boolean) => void;
  normalizedEventDates: EventDateRange[];
  onMonthSelect: (selectedMonthDate: Date) => void;
}

const MonthYearPicker: React.FC<MonthYearPickerProps> = ({
  pickerDate,
  selectedDate,
  onYearChangeInternal,
  onDateChange,
  normalizedEventDates,
  onMonthSelect,
}) => {
  const currentYear = format(pickerDate, "yyyy");

  const handleYearChange = (delta: number) => {
    const newYearDate = setYear(pickerDate, pickerDate.getFullYear() + delta);
    const newPickerDate = startOfMonth(setMonth(newYearDate, 0));

    onYearChangeInternal(newPickerDate);
    onDateChange(newPickerDate, false, true);
  };

  const hasEventInMonth = (monthIndex: number) => {
    const monthBoundaryStart = startOfMonth(setMonth(pickerDate, monthIndex));
    const monthBoundaryEnd = endOfMonth(setMonth(pickerDate, monthIndex));

    return normalizedEventDates.some(range => {
      // Check if event range overlaps with the month
      // Event overlaps if: event starts before month ends AND event ends after month starts
      return (
        range.start <= endOfDay(monthBoundaryEnd) && range.end >= startOfDay(monthBoundaryStart)
      );
    });
  };

  const months = Array.from({ length: 12 }, (_, i) => ({
    name: format(setMonth(new Date(), i), "MMM", { locale: enGB }),
    index: i,
    hasEvent: hasEventInMonth(i),
  }));

  const focusedMonthIndex =
    pickerDate.getFullYear() === selectedDate.getFullYear() ? selectedDate.getMonth() : 0;

  return (
    <div className="space-y-4 p-2">
      <div className="flex items-center justify-between px-2">
        <button
          type="button"
          onClick={() => handleYearChange(-1)}
          className="flex h-8 w-12 items-center justify-center rounded-lg bg-[#EAEFFF] text-black hover:bg-orange-500 hover:text-white"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-xl font-semibold text-black">{currentYear}</span>
        <button
          type="button"
          onClick={() => handleYearChange(1)}
          className="flex h-8 w-12 items-center justify-center rounded-lg bg-[#EAEFFF] text-black hover:bg-orange-500 hover:text-white"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {months.map(({ name, index, hasEvent }) => {
          const isActuallySelected =
            selectedDate.getMonth() === index &&
            selectedDate.getFullYear() === pickerDate.getFullYear();
          const isFocused = index === focusedMonthIndex && !isActuallySelected;

          const highlightStyle = isActuallySelected
            ? PRIMARY_COLOR
            : isFocused
              ? LIGHT_BLUE
              : "white";
          const colorStyle = isActuallySelected ? "white" : DARK_BLUE;

          return (
            <button
              key={name}
              type="button"
              onClick={() => {
                const newDate = startOfMonth(setMonth(pickerDate, index));
                onDateChange(newDate);
                onMonthSelect(newDate);
              }}
              className={cn(
                "flex h-14 w-full flex-col items-center justify-center rounded-xl text-xs font-semibold uppercase transition"
              )}
              style={{
                backgroundColor: highlightStyle,
                color: colorStyle,
              }}
            >
              {name}
              {hasEvent && (
                <span
                  className={cn("mt-1 block h-1.5 w-1.5 rounded-full")}
                  style={{ backgroundColor: isActuallySelected ? "white" : PRIMARY_COLOR }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface CalendarDayGridProps {
  viewMode: DiaryViewMode;
  selectedDate: Date;
  onDateChange: (date: Date, closePopover?: boolean) => void;
  normalizedEventDates: EventDateRange[];
  displayMonth: Date;
}

const CalendarDayGrid: React.FC<CalendarDayGridProps> = ({
  viewMode,
  selectedDate,
  onDateChange,
  normalizedEventDates,
  displayMonth,
}) => {
  const intervalStart = startOfWeek(startOfMonth(displayMonth), { weekStartsOn: WEEK_STARTS_ON });
  const intervalEnd = endOfWeek(endOfMonth(displayMonth), { weekStartsOn: WEEK_STARTS_ON });

  const days = eachDayOfInterval({ start: intervalStart, end: intervalEnd });

  const hasEvent = (day: Date) => {
    const dayStart = startOfDay(day);
    return normalizedEventDates.some(range => {
      // Check if the day falls within the event's date range
      return isWithinInterval(dayStart, {
        start: range.start,
        end: range.end,
      });
    });
  };

  const getSelectionRange = (date: Date) => {
    if (viewMode === "monthly") {
      return { start: startOfMonth(date), end: endOfMonth(date) };
    }
    if (viewMode === "weekly") {
      return {
        start: startOfWeek(date, { weekStartsOn: WEEK_STARTS_ON }),
        end: endOfWeek(date, { weekStartsOn: WEEK_STARTS_ON }),
      };
    }
    return { start: startOfDay(date), end: endOfDay(date) };
  };

  const isDaySelected = (day: Date) => {
    const { start, end } = getSelectionRange(selectedDate);
    return isWithinInterval(day, { start, end });
  };

  const handleDayClick = (day: Date) => {
    let newDate = day;
    const close = true;

    if (viewMode === "weekly") {
      newDate = startOfWeek(day, { weekStartsOn: WEEK_STARTS_ON });
    } else if (viewMode === "monthly") {
      newDate = startOfMonth(day);
    }

    onDateChange(newDate, close);
  };

  const currentDisplayMonthYear = format(displayMonth, "MMMM yyyy");

  return (
    <div className="text-black p-0">
      <div className="grid grid-cols-7 text-xs font-semibold text-gray-500 py-1">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map(day => (
          <span key={day} className="text-center">
            {day}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {days.map(day => {
          const isSelected = isDaySelected(day);
          const event = hasEvent(day);
          const dayNumber = format(day, "d");
          const isCurrentMonth = format(day, "MMMM yyyy") === currentDisplayMonthYear;

          return (
            <button
              key={format(day, "yyyyMMdd")}
              type="button"
              onClick={() => handleDayClick(day)}
              className={cn(
                "h-10 w-full flex items-center justify-center text-sm font-medium rounded-md transition relative"
              )}
              style={{
                backgroundColor: isSelected ? PRIMARY_COLOR : "transparent",
                color: isSelected ? "white" : isCurrentMonth ? DARK_BLUE : LIGHT_BLUE,
              }}
            >
              {dayNumber}
              {event && (
                <span
                  className={cn("absolute bottom-[5px] h-1.5 w-1.5 rounded-full")}
                  style={{
                    backgroundColor: isSelected ? "white" : PRIMARY_COLOR,
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const DateSelector: React.FC<DateSelectorProps> = ({
  viewMode,
  onViewModeChange,
  selectedDate,
  onDateChange,
  events = [],
  label,
  isLoading,
}) => {
  const [open, setOpen] = useState(false);
  const [showGlobalMonthPicker, setShowGlobalMonthPicker] = useState(false);
  const [displayMonth, setDisplayMonth] = useState(selectedDate);
  const [pickerDate, setPickerDate] = useState(selectedDate);

  const normalizedEventDates = useNormalizedEventDates(events);

  useEffect(() => {
    setDisplayMonth(selectedDate);
    setPickerDate(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    setDisplayMonth(selectedDate);
    setPickerDate(selectedDate);
  }, [viewMode, selectedDate]);

  useEffect(() => {
    setShowGlobalMonthPicker(false);
  }, [viewMode]);

  const handleDateChangeInternal = (
    date: Date,
    closePopover = false,
    shouldKeepGlobalPickerOpen?: boolean
  ) => {
    onDateChange(date);
    setDisplayMonth(date);
    setPickerDate(date);

    if (shouldKeepGlobalPickerOpen) {
      setShowGlobalMonthPicker(true);
    }

    if (closePopover) {
      setOpen(false);
    }
  };

  const handleYearChangeInternal = (date: Date) => {
    setPickerDate(date);
  };

  const handleMonthSelect = (selectedMonthDate: Date) => {
    let newSelectedDate = selectedMonthDate;

    if (viewMode === "weekly") {
      newSelectedDate = startOfWeek(selectedMonthDate, { weekStartsOn: WEEK_STARTS_ON });
    } else if (viewMode === "monthly") {
      newSelectedDate = startOfMonth(selectedMonthDate);
    }

    onDateChange(newSelectedDate);
    setDisplayMonth(newSelectedDate);
    setPickerDate(newSelectedDate);

    setShowGlobalMonthPicker(false);
    setOpen(false);
  };

  const weekRange = useMemo(() => {
    const from = startOfWeek(selectedDate, { weekStartsOn: WEEK_STARTS_ON });
    const to = endOfWeek(selectedDate, { weekStartsOn: WEEK_STARTS_ON });
    return { from, to };
  }, [selectedDate]);

  const headerValue = useMemo(() => {
    if (viewMode === "daily") return format(selectedDate, "MMMM yyyy");
    if (viewMode === "weekly")
      return `${format(weekRange.from, "MMM d")} - ${format(weekRange.to, "MMM d, yyyy")}`;

    return format(displayMonth, "MMMM yyyy");
  }, [viewMode, selectedDate, weekRange, displayMonth]);

  const handleHeaderClick = () => {
    if (!open) {
      setOpen(true);
    }
    setShowGlobalMonthPicker(true);
    setPickerDate(selectedDate);
  };

  const handlePrev = () => {
    // Always change by month regardless of view mode
    if (!showGlobalMonthPicker) {
      const newDisplayMonth = addMonths(displayMonth, -1);
      // Update selected date to trigger API call for the new month
      const newSelectedDate = startOfMonth(newDisplayMonth);
      // Update display month first
      setDisplayMonth(newDisplayMonth);
      setPickerDate(newDisplayMonth);
      // Then trigger API call by updating selected date
      onDateChange(newSelectedDate);
    }
  };

  const handleNext = () => {
    // Always change by month regardless of view mode
    if (!showGlobalMonthPicker) {
      const newDisplayMonth = addMonths(displayMonth, 1);
      // Update selected date to trigger API call for the new month
      const newSelectedDate = startOfMonth(newDisplayMonth);
      // Update display month first
      setDisplayMonth(newDisplayMonth);
      setPickerDate(newDisplayMonth);
      // Then trigger API call by updating selected date
      onDateChange(newSelectedDate);
    }
  };

  const renderCalendarContent = () => {
    if (isLoading) {
      return (
        <div className="flex h-[280px] w-full items-center justify-center text-[#1D2B87]">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          <span className="font-semibold">Loading events...</span>
        </div>
      );
    }

    if (showGlobalMonthPicker) {
      return (
        <MonthYearPicker
          selectedDate={selectedDate}
          pickerDate={pickerDate}
          onYearChangeInternal={handleYearChangeInternal}
          onDateChange={handleDateChangeInternal}
          normalizedEventDates={normalizedEventDates}
          onMonthSelect={handleMonthSelect}
        />
      );
    }

    return (
      <CalendarDayGrid
        viewMode={viewMode}
        selectedDate={selectedDate}
        displayMonth={displayMonth}
        onDateChange={(date, closePopover) => handleDateChangeInternal(date, closePopover, false)}
        normalizedEventDates={normalizedEventDates}
      />
    );
  };

  return (
    <Popover
      open={open}
      onOpenChange={o => {
        setOpen(o);
        if (o === true) {
          setDisplayMonth(selectedDate);
          setPickerDate(selectedDate);
          // Removed forcibly closing the month picker here
        } else {
          setShowGlobalMonthPicker(false);
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="flex h-10 min-w-[220px] items-center justify-between rounded-md border border-[#E0E4FF] bg-white px-3 text-sm font-medium text-[#1D2B87] hover:border-[#FF7A1A]/60 hover:text-[#FF7A1A]"
          disabled={isLoading}
        >
          <span>{label}</span>
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#FF7A1A]" />
          ) : (
            <CalendarDays className="h-4 w-4 text-slate-500" />
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-[380px] dairy-cal rounded-md p-4 border border-[#E0E4FF] bg-white shadow-[0_30px_65px_-25px_rgba(29,43,135,0.45)]"
      >
        {isLoading ? (
          renderCalendarContent()
        ) : (
          <Tabs
            value={viewMode}
            onValueChange={v => {
              const newMode = v as DiaryViewMode;
              onViewModeChange(newMode);
              setDisplayMonth(selectedDate);
              setPickerDate(selectedDate);
              setShowGlobalMonthPicker(false);
            }}
          >
            <div className="space-y-3">
              <TabsList className="flex w-full justify-between bg-[#F5F6FF] p-0 text-sm font-semibold border-b border-gray-100 rounded-sm">
                <TabsTrigger
                  value="daily"
                  onClick={() => onViewModeChange("daily")}
                  className="flex-1 px-4 py-2 text-black data-[state=active]:bg-[#FF7A1A] data-[state=active]:text-white data-[state=active]:shadow-none"
                  style={{
                    backgroundColor: viewMode === "daily" ? PRIMARY_COLOR : "#ECF1FA",
                    color: viewMode === "daily" ? "white" : DARK_BLUE,
                  }}
                >
                  Daily
                </TabsTrigger>
                <TabsTrigger
                  value="weekly"
                  onClick={() => onViewModeChange("weekly")}
                  className="flex-1 rounded-none px-4 py-2 text-black data-[state=active]:bg-[#FF7A1A] data-[state=active]:text-white data-[state=active]:shadow-none"
                  style={{
                    backgroundColor: viewMode === "weekly" ? PRIMARY_COLOR : "#ECF1FA",
                    color: viewMode === "weekly" ? "white" : DARK_BLUE,
                  }}
                >
                  Weekly
                </TabsTrigger>
                <TabsTrigger
                  value="monthly"
                  onClick={() => onViewModeChange("monthly")}
                  className="flex-1 px-4 py-2 text-black data-[state=active]:bg-[#FF7A1A] data-[state=active]:text-white data-[state=active]:shadow-none"
                  style={{
                    backgroundColor: viewMode === "monthly" ? PRIMARY_COLOR : "#ECF1FA",
                    color: viewMode === "monthly" ? "white" : DARK_BLUE,
                  }}
                >
                  Monthly
                </TabsTrigger>
              </TabsList>

              <div className="p-2 bg-[#F5F6FF] border border-gray-200 rounded-md">
                {!showGlobalMonthPicker && (
                  <div className="flex items-center justify-between space-y-3 pb-3">
                    <div className="flex items-center justify-between gap-2 w-[100%]">
                      <button
                        type="button"
                        onClick={handlePrev}
                        className="flex h-9 w-9 items-center justify-center rounded-md border border-[#E1E5FF] bg-[#C4D3F2] text-[#1D2B87] hover:border-[#FF7A1A]/60 hover:text-[#FF7A1A]"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>

                      <button
                        type="button"
                        onClick={handleHeaderClick}
                        className="rounded-md px-4 py-1 text-[16px] font-semibold text-slate-800 transition"
                      >
                        {headerValue}
                      </button>

                      <button
                        type="button"
                        onClick={handleNext}
                        className="flex h-9 w-9 items-center justify-center rounded-md border border-[#E1E5FF] bg-[#C4D3F2] text-[#1D2B87] hover:border-[#FF7A1A]/60 hover:text-[#FF7A1A]"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                )}

                <div className="">{renderCalendarContent()}</div>
              </div>
            </div>
          </Tabs>
        )}
      </PopoverContent>
    </Popover>
  );
};
