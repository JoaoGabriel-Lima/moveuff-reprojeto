"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStudy } from "@/providers/study-provider";
import {
  PiBicycleFill,
  PiDatabase,
  PiHouseFill,
  PiMapPin,
} from "react-icons/pi";

export default function Layout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const { sessionId } = useStudy();
  const sessionSuffix = sessionId ? "?studySession=" + sessionId : "";
  return (
    <div className="flex w-full bg-[#17171C]">
      <nav className="flex  px-3 w-full max-w-[300px] flex-1 bg-[#17171C] flex-col">
        <div className="w-full py-4 flex justify-center items-center">
          <Image
            src="/logoDark.png"
            className="dark:block hidden"
            alt="MoveUFF"
            width={70}
            priority={true}
            height={70}
            quality={100}
          />
          <Image
            src="/logo.png"
            className="dark:hidden"
            alt="MoveUFF"
            width={70}
            priority={true}
            height={70}
            quality={100}
          />
        </div>
        <hr className="w-full border border-dashed " />
        <div className="flex flex-col mt-4 gap-2">
          <Link
            href={"/dashboard" + sessionSuffix}
            data-study-id="nav-overview"
            className={`w-full  ${
              pathname == "/dashboard"
                ? "bg-[#31313b] text-white"
                : "hover:bg-[#27272f] text-[#888dae]"
            } transition-background rounded-lg p-3  flex justify-start items-center gap-3`}
          >
            <PiHouseFill
              className={` ${
                pathname == "/dashboard" && "text-[#955dce]"
              } text-2xl`}
            />
            <span>Início</span>
          </Link>
          <Link
            href={"/mapa" + sessionSuffix}
            data-study-id="nav-map"
            className={`w-full  ${
              pathname == "/mapa"
                ? "bg-[#31313b] text-white"
                : "hover:bg-[#27272f] text-[#888dae]"
            } transition-background rounded-lg p-3  flex justify-start items-center gap-3`}
          >
            <PiMapPin
              className={` ${pathname == "/mapa" && "text-[#955dce]"} text-2xl`}
            />
            <span>Mapa</span>
          </Link>
          <Link
            href={"/dashboard/monitoramento" + sessionSuffix}
            data-study-id="nav-monitoring"
            className={`w-full  ${
              pathname === "/dashboard/monitoramento" ||
              pathname.startsWith("/dashboard/bicicleta")
                ? "bg-[#31313b] text-white"
                : "hover:bg-[#27272f] text-[#888dae]"
            } transition-background rounded-lg p-3  flex justify-start items-center gap-3`}
          >
            <PiBicycleFill
              className={` ${
                (pathname === "/dashboard/monitoramento" ||
                  pathname.startsWith("/dashboard/bicicleta")) &&
                "text-[#955dce]"
              } text-2xl`}
            />
            <span>Monitoramento</span>
          </Link>
          <Link
            href={"/dashboard/logs" + sessionSuffix}
            data-study-id="nav-logs"
            className={`w-full  ${
              pathname == "/dashboard/logs"
                ? "bg-[#31313b] text-white"
                : "hover:bg-[#27272f] text-[#888dae]"
            } transition-background rounded-lg p-3  flex justify-start items-center gap-3`}
          >
            <PiDatabase
              className={` ${
                pathname == "/dashboard/logs" && "text-[#955dce]"
              } text-2xl`}
            />
            <span>Log de Eventos</span>
          </Link>
        </div>
      </nav>
      <div className="w-full flex flex-1 m-1 outline-1 outline outline-[#2E2C35] bg-[#212026] rounded-2xl px-12 py-8">
        {children}
      </div>
    </div>
  );
}
