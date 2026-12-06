import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

export default function YearDayEnergyProduction() {
  const chartData = [
    { month: "Jan", production: 0, used: 0 },
    { month: "Fev", production: 0, used: 0 },
    { month: "Mar", production: 0, used: 0 },
    { month: "Abr", production: 0, used: 0 },
    { month: "Mai", production: 0, used: 0 },
    { month: "Jun", production: 0, used: 0 },
    { month: "Jul", production: 0, used: 0 },
    { month: "Ago", production: 0, used: 0 },
    { month: "Set", production: 2, used: 1 },
    { month: "Out", production: 3, used: 1 },
    { month: "Nov", production: 0, used: 0 },
    { month: "Dez", production: 0, used: 0 },
  ];
  const chartConfig = {
    production: {
      label: "Produção",
      color: "#5b3a7e",
    },
    used: {
      label: "Utilização",
      color: "#f0a500",
    },
  } satisfies ChartConfig;
  return (
    <ChartContainer config={chartConfig} className="h-[200px]">
      <AreaChart
        className="w-full "
        accessibilityLayer
        data={chartData}
        margin={{
          left: -25,
          right: 12,
        }}
      >
        <CartesianGrid
          vertical={true}
          style={{ stroke: "#505066", strokeWidth: 1, opacity: 0.5 }}
        />
        <YAxis />
        <XAxis
          dataKey="month"
          tickLine={true}
          axisLine={true}
          style={{ fill: "#cacaca" }}
          interval={"preserveEnd"}
          tickMargin={8}
          tickFormatter={(value) => value.slice(0, 3)}
        />
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent indicator="dot" hideLabel />}
        />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <defs>
          <linearGradient id="fillProduction" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#955ecc" stopOpacity={0.8} />
            <stop offset="95%" stopColor="#955ecc" stopOpacity={0.2} />
          </linearGradient>
          <linearGradient id="fillUsed" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#f0a500" stopOpacity={0.8} />
            <stop offset="95%" stopColor="#f0a500" stopOpacity={0.1} />
          </linearGradient>
        </defs>
        <Area
          dataKey="production"
          type="bump"
          fill="url(#fillProduction)"
          fillOpacity={0.4}
          stroke="#925dca"
        />
        <Area
          dataKey="used"
          type="bump"
          fill="url(#fillUsed)"
          fillOpacity={0.4}
          stroke="#f0a500"
        />
      </AreaChart>
    </ChartContainer>
  );
}
