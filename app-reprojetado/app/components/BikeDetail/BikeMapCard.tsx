"use client";

import type { StudyBikeSnapshot } from "@/lib/study/domain";
import { studyRuntime } from "@/lib/study/study-runtime";
import StudyMap from "@/app/components/study-map/study-map-loader";

export default function BikeMapCard({
  bike,
  items = [],
}: Readonly<{
  bike: StudyBikeSnapshot;
  items?: Array<{ label: string; value: string; tone?: "default" | "good" | "warning" }>;
}>) {
  return (
    <div className="flex h-full flex-col gap-4 rounded-lg bg-[#28272f] p-5 shadow-sm outline outline-1 outline-[#353440]">
      <StudyMap
        scenario={studyRuntime.getScenario()}
        bikes={[bike]}
        selectedBikeId={bike.id}
        showRoute
        showStations={false}
        showExpectedAreaLabel={false}
        zoom={17}
        className="h-[320px]"
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <div key={item.label} className="flex min-w-0 items-center gap-2 rounded-md bg-[#302f38] px-3 py-2">
            <div className={`h-2 w-2 rounded-full ${item.tone === "good" ? "bg-emerald-400" : item.tone === "warning" ? "bg-amber-400" : "bg-slate-500"}`} />
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.12em] text-slate-500">{item.label}</div>
              <div className="truncate text-sm text-slate-200">{item.value || "---"}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
