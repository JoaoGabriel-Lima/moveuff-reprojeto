"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { DEFAULT_PREFERENCES, usePreferences } from "@/components/moveuff/preferences-provider";

export default function EntrarPage() {
  const router = useRouter();
  const { prefs, setPref } = usePreferences();
  const [name, setName] = useState(prefs.operatorName === DEFAULT_PREFERENCES.operatorName ? "" : prefs.operatorName);

  const enter = () => {
    setPref("operatorName", name.trim() || DEFAULT_PREFERENCES.operatorName);
    router.push("/operacao");
  };

  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-background-full p-6">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          enter();
        }}
        className="moveuff-enter flex w-full max-w-sm flex-col gap-6 rounded-3xl border border-border-button-default bg-background-primary-default p-8"
      >
        <span className="self-start">
          <Image src="/logo.png" alt="MoveUFF" width={96} height={36} priority className="theme-logo-light h-9 w-auto" />
          <Image src="/logoDark.png" alt="" width={96} height={36} priority className="theme-logo-dark h-9 w-auto" />
        </span>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-title-2-medium text-text-primary">Entrar no MoveUFF</h1>
          <p className="text-pretty text-body-regular text-text-secondary">Diga como quer ser identificado na operação deste turno.</p>
        </div>
        <Input label="Seu nome" value={name} onChange={setName} placeholder="Ex.: Ana Souza" />
        <Button type="submit">
          Entrar
        </Button>
      </form>
    </main>
  );
}
