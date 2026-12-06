"use client";

import dynamic from "next/dynamic";

export const FleetMap = dynamic(() => import("./fleet-map").then((m) => m.FleetMap), {
  ssr: false,
  loading: () => <div className="h-full min-h-[320px] motion-safe:animate-pulse bg-background-tertiary-default" />,
});
