"use client";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, addMonths, subMonths, isSameDay, isToday } from "date-fns";
import { ko } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface CalendarEvent {
  date: string;
  label: string;
  color?: string;
}

interface CalendarWidgetProps {
  events?: CalendarEvent[];
  onDateClick?: (date: Date) => void;
  className?: string;
}

export function CalendarWidget({ events = [], onDateClick, className }: CalendarWidgetProps) {
  const [current, setCurrent] = useState(new Date());
  const start = startOfMonth(current);
  const end = endOfMonth(current);
  const days = eachDayOfInterval({ start, end });
  const startDay = getDay(start);
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];

  const getEvents = (date: Date) => events.filter((e) => isSameDay(new Date(e.date), date));

  return (
    <div className={cn("", className)}>
      <div className="flex items-center justify-between mb-4">
        <button onClick={() => setCurrent(subMonths(current, 1))} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-semibold text-gray-900 dark:text-gray-100">
          {format(current, "yyyy년 M월", { locale: ko })}
        </span>
        <button onClick={() => setCurrent(addMonths(current, 1))} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-px">
        {weekdays.map((d) => (
          <div key={d} className="text-center text-xs font-medium text-gray-500 dark:text-gray-400 py-2">{d}</div>
        ))}
        {Array.from({ length: startDay }).map((_, i) => <div key={`e${i}`} />)}
        {days.map((day) => {
          const dayEvents = getEvents(day);
          return (
            <button
              key={day.toISOString()}
              onClick={() => onDateClick?.(day)}
              className={cn(
                "relative h-10 text-sm rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors",
                isToday(day) && "bg-brand-blue/10 font-bold text-brand-blue dark:text-blue-400"
              )}
            >
              {format(day, "d")}
              {dayEvents.length > 0 && (
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-brand-orange" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
