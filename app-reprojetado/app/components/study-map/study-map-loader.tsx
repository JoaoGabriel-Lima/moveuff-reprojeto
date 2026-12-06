"use client";

import dynamic from "next/dynamic";

const StudyMap = dynamic(() => import("./study-map"), { ssr: false, loading: () => <div className="h-full min-h-[320px] animate-pulse bg-[#20242e]" /> });

export default StudyMap;
