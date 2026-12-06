import { PiSolarPanel, PiWarehouse } from "react-icons/pi";

export default function LockStationFlow({
  lockStation,
}: Readonly<{
  lockStation: {
    id: number;
    name: string;
    address: string;
    available: number;
  };
}>) {
  return (
    <div
      key={lockStation.id}
      className="p-5 rounded-2xl flex gap-4 bg-neutral-100 dark:bg-neutral-800 cursor-pointer items-center"
    >
      <PiWarehouse className="text-3xl dark:text-white text-black" />
      <div className="flex flex-col dark:text-[#e9f2ff] text-[#213a5f]">
        <div className="flex gap-1 items-center">
          <span className="font-semibold">{lockStation.name}</span>
        </div>
        <div className="flex text-xs font-normal">
          <span className="text-slate-400 dark:text-slate-300">
            {lockStation.address}
          </span>
          <span className="text-slate-400 dark:text-slate-300 mx-1">{` • `}</span>
          <span className="dark:text-green-400 text-green-600">
            {lockStation.available} vagas disponíveis
          </span>
        </div>
      </div>
    </div>
  );
}
