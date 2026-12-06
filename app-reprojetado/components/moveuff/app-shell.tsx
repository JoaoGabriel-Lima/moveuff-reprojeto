"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  CommandPalette,
  CommandPaletteItem,
  CommandPaletteSection,
} from "@/components/base/command-palette/command-palette";
import { Drawer } from "@/components/base/drawer/drawer";
import { MenuIcon, SearchIcon } from "@/components/foundations/icons";
import Image from "next/image";
import Link from "next/link";
import { TemplateCopyProvider } from "@/components/foundations/template-copy/template-copy";
import { translatePt } from "@/lib/moveuff/copy-pt";
import { levelOf, LEVEL_LABEL, type FleetLevel } from "@/lib/moveuff/fleet-state";

const SEARCH_ORDER: Record<FleetLevel, number> = { crit: 0, offline: 1, warn: 2, info: 3, ok: 4 };
import { bikeColorOf } from "@/lib/moveuff/bike-color";
import { LockStationIcon, PurpleBikeIcon, RechargeStationIcon, YellowBikeIcon } from "./palette-icons";
import { StateIcon } from "./state-icons";
import type { BikeId } from "@/lib/study/domain";
import { useStudy } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";
import { Toaster } from "@/components/base/toast/toast";
import { AppSidebar } from "./app-sidebar";
import { NAV_GROUPS } from "./nav";
import { OccurrenceAlerts } from "./occurrence-alerts";
import { OperationsProvider } from "./operations-provider";
import { SoundProvider } from "./sound-provider";
import { usePreferences } from "./preferences-provider";

export function AppShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const router = useRouter();
  const { sessionId, snapshot, setSelectedBikeId } = useStudy();
  const { track } = useTelemetry();
  const { prefs } = usePreferences();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const hrefSuffix = sessionId ? `?studySession=${sessionId}` : "";

  const selected =
    NAV_GROUPS.flatMap((g) => g.items).find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.key ??
    "operacao";
  const pages = NAV_GROUPS.flatMap((g) => g.items).filter((i) => i.ready);

  const onAction = (key: React.Key) => {
    const id = String(key);
    setSearchOpen(false);
    if (id.startsWith("bike:")) {
      const bikeId = id.slice(5) as BikeId;
      track("search_used", "search-palette", { result: "bike" });
      setSelectedBikeId(bikeId);
      router.push(`/operacao${hrefSuffix}`);
      return;
    }
    if (id.startsWith("station:")) {
      track("search_used", "search-palette", { result: "station" });
      router.push(`/estacoes/${id.slice(8)}${hrefSuffix}`);
      return;
    }
    const page = pages.find((p) => p.key === id);
    if (page) router.push(`${page.href}${hrefSuffix}`);
  };

  return (
    <TemplateCopyProvider translate={translatePt}>
    <OperationsProvider>
    <SoundProvider>
    <div className="flex h-dvh w-full flex-col gap-2 bg-background-full p-2 md:flex-row md:gap-4 md:p-4">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-xl bg-background-primary-default px-4 py-2 text-body-medium text-text-primary shadow-sidebar outline-none focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus-visible:ring-2 focus-visible:ring-border-focus-ring"
      >
        Pular para o conteúdo
      </a>
      <AppSidebar selected={selected} hrefSuffix={hrefSuffix} onSearch={() => setSearchOpen(true)} />
      <header className="flex shrink-0 items-center justify-between gap-2 rounded-3xl border border-border-button-white bg-background-secondary-default py-1.5 ps-1.5 pe-2 shadow-sidebar md:hidden">
        <button
          type="button"
          aria-label="Abrir o menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
          className="flex size-10 cursor-pointer items-center justify-center rounded-full text-foreground-icon-secondary outline-none hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        >
          <MenuIcon className="size-5" aria-hidden />
        </button>
        <Link href={`/operacao${hrefSuffix}`} aria-label="MoveUFF, ir para a Operação" className="flex h-9 items-center">
          <Image src="/logo.png" alt="MoveUFF" width={84} height={32} className="theme-logo-light h-8 w-auto object-contain" priority />
          <Image src="/logoDark.png" alt="" width={84} height={32} className="theme-logo-dark h-8 w-auto object-contain" priority />
        </Link>
        <button
          type="button"
          aria-label="Buscar bicicleta"
          onClick={() => setSearchOpen(true)}
          className="flex size-10 cursor-pointer items-center justify-center rounded-full bg-background-tertiary-default text-foreground-icon-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        >
          <SearchIcon className="size-5" aria-hidden />
        </button>
      </header>
      <Drawer
        placement="start"
        size="sm"
        aria-label="Navegação"
        isOpen={menuOpen}
        onOpenChange={setMenuOpen}
        overlayClassName="md:hidden"
        className="border-0 bg-transparent p-0 py-0 shadow-none"
      >
        <AppSidebar
          selected={selected}
          hrefSuffix={hrefSuffix}
          onSearch={() => setSearchOpen(true)}
          onClose={() => setMenuOpen(false)}
        />
      </Drawer>
      <div id="conteudo" tabIndex={-1} className="flex min-w-0 flex-1 flex-col outline-none max-md:min-h-0">
        {children}
      </div>
      <CommandPalette isOpen={searchOpen} onOpenChange={setSearchOpen} onAction={onAction}>
        <CommandPaletteSection title="Bicicletas">
          {[...snapshot.bikes]
            .sort((a, b) => SEARCH_ORDER[levelOf(a)] - SEARCH_ORDER[levelOf(b)] || a.label.localeCompare(b.label))
            .map((bike) => {
            const level = levelOf(bike);
            const needsAttention = level !== "ok" && level !== "info";
            const tone = level === "crit" ? "text-state-crit" : level === "warn" ? "text-state-warn" : "text-state-offline";
            return (
              <CommandPaletteItem
                key={bike.id}
                id={`bike:${bike.id}`}
                textValue={`${bike.label} ${LEVEL_LABEL[level]}`}
                icon={bikeColorOf(bike.id) === "purple" ? PurpleBikeIcon : YellowBikeIcon}
                description={LEVEL_LABEL[level]}
              >
                {needsAttention ? (
                  <span className={`inline-flex items-center gap-2 ${tone}`}>
                    {bike.label}
                    <StateIcon level={level} className="size-4 shrink-0" />
                  </span>
                ) : (
                  bike.label
                )}
              </CommandPaletteItem>
            );
          })}
        </CommandPaletteSection>
        <CommandPaletteSection title="Estações">
          {snapshot.stations.map((station) => (
            <CommandPaletteItem
              key={station.id}
              id={`station:${station.id}`}
              textValue={`${station.name} ${station.address}`}
              icon={station.docks.length > 0 ? RechargeStationIcon : LockStationIcon}
              description={`${station.available} de ${station.capacity} vagas livres`}
            >
              {station.name}
            </CommandPaletteItem>
          ))}
        </CommandPaletteSection>
        <CommandPaletteSection title="Ir para">
          {pages.map((page) => (
            <CommandPaletteItem key={page.key} id={page.key} icon={page.icon}>
              {page.label}
            </CommandPaletteItem>
          ))}
        </CommandPaletteSection>
      </CommandPalette>
      {prefs.toasts ? <Toaster aria-label="Avisos" closeLabel="Fechar aviso" /> : null}
      <OccurrenceAlerts />
    </div>
    </SoundProvider>
    </OperationsProvider>
    </TemplateCopyProvider>
  );
}
