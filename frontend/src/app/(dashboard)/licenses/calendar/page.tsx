"use client";
import { useState } from "react";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, addMonths, subMonths, isSameDay, isToday } from "date-fns";
import { ko } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { License } from "@/types";

export default function LicenseCalendarPage() {
  const [current, setCurrent] = useState(new Date());
  const monthStr = format(current, "yyyy-MM");

  const { data: licenses, loading } = useApi<License[]>(
    () => api.get("/api/licenses/calendar", { month: monthStr }),
    [monthStr]
  );

  const start = startOfMonth(current);
  const end = endOfMonth(current);
  const days = eachDayOfInterval({ start, end });
  const startDay = getDay(start);
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];

  const getLicenses = (date: Date) => licenses?.filter((l) => isSameDay(new Date(l.end_date), date)) || [];

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">라이선스 만료 캘린더</h2>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <button onClick={() => setCurrent(subMonths(current, 1))} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <CardTitle>{format(current, "yyyy년 M월", { locale: ko })}</CardTitle>
            <button onClick={() => setCurrent(addMonths(current, 1))} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? <Skeleton className="h-96 w-full" /> : (
            <div className="grid grid-cols-7 gap-px bg-gray-200 dark:bg-gray-700 rounded-lg overflow-hidden">
              {weekdays.map((d) => (
                <div key={d} className="bg-gray-50 dark:bg-gray-800 p-3 text-center text-sm font-medium text-gray-500">{d}</div>
              ))}
              {Array.from({ length: startDay }).map((_, i) => (
                <div key={`e${i}`} className="bg-white dark:bg-gray-800 p-3 min-h-[100px]" />
              ))}
              {days.map((day) => {
                const dayLicenses = getLicenses(day);
                return (
                  <div key={day.toISOString()} className={cn(
                    "bg-white dark:bg-gray-800 p-2 min-h-[100px]",
                    isToday(day) && "ring-2 ring-brand-blue ring-inset"
                  )}>
                    <div className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{format(day, "d")}</div>
                    <div className="space-y-1">
                      {dayLicenses.slice(0, 3).map((l) => (
                        <div key={l.id} className="text-xs bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 rounded px-1.5 py-0.5 truncate">
                          {l.customer_name} - {l.product_name}
                        </div>
                      ))}
                      {dayLicenses.length > 3 && (
                        <span className="text-xs text-gray-400">+{dayLicenses.length - 3}건</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
