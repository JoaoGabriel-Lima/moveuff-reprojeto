"use client";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { ptBR } from "date-fns/locale";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import DayEnergyProduction from "./dayEnergyProduction";
import YearDayEnergyProduction from "./yearEnergyProduction";

export function EnergyProductionGraph() {
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [period, setPeriod] = useState<string>("year");

  const formatString = () => {
    switch (period) {
      case "year":
        return "yyyy";
      case "month":
        return "MM/yyyy";
      case "day":
        return "dd/MM/yyyy";
      default:
        return "yyyy";
    }
  };
  return (
    <div className="w-full relative min-h-[50px] bg-[#434252] p-4 rounded-lg flex flex-col">
      <header className="flex w-full items-center justify-between pb-4">
        <div className="flex  items-start flex-col">
          <span className="text-left">Energia Gerada</span>
          <span className="text-xs text-gray-300">(kWh)</span>
        </div>
        <div className=" flex gap-2">
          <Select
            onValueChange={(e) => {
              setPeriod(e);
            }}
            value={period}
          >
            <SelectTrigger className="w-[90px] bg-[#626078] text-xs border-[#474557] focus:outline-none focus:border-none ">
              <SelectValue placeholder="Período" className="text-xs" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="year">Ano</SelectItem>
              <SelectItem value="month">Mês</SelectItem>
              <SelectItem value="day">Dia</SelectItem>
            </SelectContent>
          </Select>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                color="primary"
                variant={"outline"}
                className={cn(
                  " justify-start text-left text-xs font-normal bg-[#626078] border-[#474557] text-white",
                  !date && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {date ? (
                  format(date, formatString(), {
                    locale: ptBR,
                  })
                ) : (
                  <span>Selecione uma data</span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                locale={ptBR}
                selected={date}
                onSelect={setDate}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>
      </header>
      {period === "day" && <DayEnergyProduction />}
      {period === "year" && <YearDayEnergyProduction />}
    </div>
  );
}
