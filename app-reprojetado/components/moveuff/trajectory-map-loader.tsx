"use client";

import dynamic from "next/dynamic";

export const TrajectoryMap = dynamic(() => import("./trajectory-map"), {
  ssr: false,
  loading: () => <div className="h-full min-h-[320px] motion-safe:animate-pulse bg-background-tertiary-default" />,
});
