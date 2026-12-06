"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/base/buttons/button";
import { MapPinIcon } from "@/components/foundations/icons";
import { Input } from "@/components/base/input/input";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Switch } from "@/components/base/switch/switch";
import { play } from "cuelume";
import { toast } from "@/components/base/toast/toast";
import { useOperations } from "@/components/moveuff/operations-provider";
import { useSound } from "@/components/moveuff/sound-provider";
import { Card, Page, PageHeader } from "@/components/moveuff/page-header";
import {
  DEFAULT_PREFERENCES,
  usePreferences,
  type Preferences,
} from "@/components/moveuff/preferences-provider";

function Row({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-separator-border py-4 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex min-w-0 max-w-md flex-col gap-0.5">
        <span className="text-body-medium text-text-primary">{label}</span>
        {description ? (
          <span className="text-pretty text-body-regular text-text-secondary">
            {description}
          </span>
        ) : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Segmented<K extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: K;
  options: ReadonlyArray<readonly [K, string]>;
  onChange: (v: K) => void;
}) {
  return (
    <SegmentedControl
      aria-label={label}
      selectedKeys={[value]}
      onSelectionChange={(keys) => {
        const next = [...keys][0] as K | undefined;
        if (next) onChange(next);
      }}
    >
      {options.map(([id, text]) => (
        <SegmentedControlItem key={id} id={id}>
          {text}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

const APP_VERSION = [
  process.env.NEXT_PUBLIC_APP_VERSION,
  process.env.NEXT_PUBLIC_APP_COMMIT,
]
  .filter(Boolean)
  .join(" · ");

export default function PreferenciasPage() {
  const { prefs, setPref, reset } = usePreferences();
  const { reset: resetOperations } = useOperations();
  const sound = useSound();
  const toggle =
    (key: "showArea" | "showPlates" | "showStations" | "toasts") =>
    (value: boolean) => {
      setPref(key, value as Preferences[typeof key]);
      sound.ui("toggle", { direction: value ? "forward" : "back" });
    };
  const toggleUiSounds = async (value: boolean) => {
    setPref("uiSounds", value);
    if (value && (await sound.unlock())) play("toggle", { emphasis: "subtle" });
  };
  const toggleAlertSound = async (value: boolean) => {
    setPref("alertSound", value);
    if (value) await sound.unlock();
  };

  return (
    <Page routeId="route-preferences">
      <PageHeader
        title="Preferências"
        description="Ajuste a tela ao seu jeito de trabalhar."
      />

      <Card title="Conta">
        <Row label="Nome" description="Aparece no canto da barra lateral.">
          <Input
            aria-label="Seu nome"
            value={prefs.operatorName}
            onChange={(value) => setPref("operatorName", value)}
            onBlur={() => {
              if (!prefs.operatorName.trim())
                setPref("operatorName", DEFAULT_PREFERENCES.operatorName);
            }}
            className="w-56"
          />
        </Row>
      </Card>

      <Card title="Aparência">
        <Row
          label="Tema"
          description="Claro, escuro ou o mesmo do seu computador."
        >
          <Segmented
            label="Tema"
            value={prefs.theme}
            options={[
              ["light", "Claro"],
              ["dark", "Escuro"],
              ["system", "Automático"],
            ]}
            onChange={(v) => setPref("theme", v)}
          />
        </Row>
        <Row
          label="Contraste"
          description="Alto escurece textos de apoio, ícones e bordas. Automático segue a opção de aumentar contraste do seu computador."
        >
          <Segmented
            label="Contraste"
            value={prefs.contrast}
            options={[
              ["standard", "Padrão"],
              ["more", "Alto"],
              ["system", "Automático"],
            ]}
            onChange={(v) => setPref("contrast", v)}
          />
        </Row>
        <Row
          label="Tamanho do texto"
          description="Aumenta o texto e a interface juntos, como o zoom do navegador."
        >
          <Segmented
            label="Tamanho do texto"
            value={prefs.textSize}
            options={[
              ["default", "Padrão"],
              ["large", "Grande"],
              ["larger", "Maior"],
            ]}
            onChange={(v) => setPref("textSize", v)}
          />
        </Row>
        <Row
          label="Densidade das listas"
          description="Compacta mostra mais bicicletas na mesma altura."
        >
          <Segmented
            label="Densidade das listas"
            value={prefs.density}
            options={[
              ["comfortable", "Confortável"],
              ["compact", "Compacta"],
            ]}
            onChange={(v) => setPref("density", v)}
          />
        </Row>
      </Card>

      <Card title="Mapa">
        <Row
          label="Mostrar a área de operação"
          description="Contorna no mapa a região onde as bicicletas devem ficar."
        >
          <Switch
            aria-label="Mostrar a área de operação"
            isSelected={prefs.showArea}
            onChange={toggle("showArea")}
          />
        </Row>
        <Row
          label="Mostrar as placas"
          description="Escreve a placa em cima de cada bicicleta. A bicicleta selecionada sempre mostra."
        >
          <Switch
            aria-label="Mostrar as placas"
            isSelected={prefs.showPlates}
            onChange={toggle("showPlates")}
          />
        </Row>
        <Row
          label="Mostrar as estações"
          description="Exibe as estações de recarga e de travas no mapa."
        >
          <Switch
            aria-label="Mostrar as estações"
            isSelected={prefs.showStations}
            onChange={toggle("showStations")}
          />
        </Row>
      </Card>

      <Card title="Avisos">
        <Row
          label="Avisos na tela"
          description="Mostra no canto quando surge uma ocorrência nova e confirma suas ações, como abrir um chamado."
        >
          <Switch
            aria-label="Avisos na tela"
            isSelected={prefs.toasts}
            onChange={toggle("toasts")}
          />
        </Row>
      </Card>

      <Card title="Sons">
        <Row
          label="Sons da interface"
          description="Um toque curto ao concluir algo importante: abrir ou concluir um chamado, resolver uma ocorrência, executar um comando, enviar uma mensagem. Não tocam ao navegar, filtrar ou digitar."
        >
          <Switch
            aria-label="Sons da interface"
            isSelected={prefs.uiSounds}
            onChange={toggleUiSounds}
          />
        </Row>
        <Row
          label="Alerta sonoro"
          description="Toca uma vez quando surge uma ocorrência nova, e no máximo uma vez a cada 5 segundos. Fica desligado até você ligar."
        >
          <div className="flex items-center gap-4">
            <Button
              variant="secondary"
              size="small"
              data-study-id="alert-sound-preview"
              onClick={() => void sound.previewAlert()}
            >
              Ouvir
            </Button>
            <Switch
              aria-label="Alerta sonoro"
              isSelected={prefs.alertSound}
              onChange={toggleAlertSound}
            />
          </div>
        </Row>
      </Card>

      <Card title="Dados deste turno">
        <Row
          label="Ações registradas"
          description="Reconhecimentos, chamados, comandos, observações e mensagens ficam só nesta aba. Limpar começa o turno do zero."
        >
          <Button
            variant="secondary"
            data-study-id="operations-reset"
            onClick={() => {
              resetOperations();
              toast.success("Ações limpas");
            }}
          >
            Limpar ações
          </Button>
        </Row>
        <Row
          label="Restaurar preferências"
          description="Volta tema, contraste, tamanho do texto, mapa e avisos aos padrões."
        >
          <Button
            variant="secondary"
            onClick={() => {
              reset();
              toast.success("Preferências restauradas");
            }}
          >
            Restaurar
          </Button>
        </Row>
      </Card>
      <Card title="Acessibilidade">
        <div className="flex max-w-2xl flex-col gap-2 text-pretty text-body-regular text-text-secondary">
          <p>
            O MoveUFF segue as diretrizes de acessibilidade{" "}
            <a
              href="https://www.w3.org/TR/WCAG22/"
              target="_blank"
              className="text-accent-600 dark:text-accent-400 font-medium underline underline-offset-2"
              rel="noopener noreferrer"
            >
              WCAG 2.2
            </a>
            , nível AA.
          </p>
          <p>
            O mapa não é lido por leitores de tela. A fila ao lado mostra as
            mesmas informações.
          </p>
        </div>
      </Card>

      <Card title="Sobre">
        <div className="flex w-full justify-between flex-wrap gap-x-5 gap-y-1.5">
          <span className="text-body-medium text-text-primary">Versão</span>
          <span
            className="text-body-regular tabular-nums text-text-secondary"
            data-study-id="app-version"
          >
            {APP_VERSION}
          </span>
        </div>

        <div className="flex w-full justify-between flex-wrap gap-x-5 gap-y-1.5">
          <span className="text-body-medium text-text-primary">
            Licença de uso em laboratório
          </span>
          <span className="text-pretty text-body-regular text-text-secondary">
            Concedida pelo Instituto de Computação da UFF
          </span>
        </div>
      </Card>
    </Page>
  );
}
