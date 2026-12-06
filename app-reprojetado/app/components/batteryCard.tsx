"use client";

export function BatteryCard({
  battery,
}: Readonly<{
  battery: number;
}>) {
  return (
    <svg className="w-full h-full" viewBox="0 0 100 100">
      <circle
        className="dark:text-neutral-700 text-neutral-300 stroke-current"
        strokeWidth="10"
        cx="50"
        cy="50"
        r="40"
        fill="transparent"
      ></circle>

      <circle
        className={`${
          battery > 50 ? "text-green-400" : "text-red-400"
        }  progress-ring__circle stroke-current`}
        strokeWidth="10"
        strokeLinecap="round"
        cx="50"
        cy="50"
        r="40"
        fill="transparent"
        strokeDasharray="251.2"
        strokeDashoffset={`calc(251.2 - (251.2 * ${battery}) / 100)`}
      ></circle>

      <text
        x="50"
        y="50"
        fontFamily="Verdana"
        fontSize="21"
        textAnchor="middle"
        alignmentBaseline="middle"
        color="white"
        className="dark:text-white dark:fill-white"
      >
        {battery}%
      </text>
    </svg>
  );
}
