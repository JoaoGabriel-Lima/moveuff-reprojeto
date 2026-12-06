import type { StudyBikeSnapshot, StudyStation } from "@/lib/study/domain";
import type { FleetCause } from "./fleet-state";
import type { Evidence, Hypothesis } from "./occurrence";
import { LONG_IDLE_MIN, LONG_USE_MIN, LOW_BATTERY_IN_USE, SPEED_LIMIT_KMH, TEMPERATURE_LIMIT_C } from "./urgency";

type Line = Evidence | false | null | undefined;

const num = (value: number) => value.toLocaleString("pt-BR");
const forIt = (text: string): Evidence => ({ tone: "for", text });
const against = (text: string): Evidence => ({ tone: "against", text });
const neutral = (text: string): Evidence => ({ tone: "neutral", text });

function hypothesis(id: string, title: string, lines: Line[]): Hypothesis {
  return { id, title, evidence: lines.filter((line): line is Evidence => Boolean(line)) };
}

interface Ctx {
  bike: StudyBikeSnapshot;
  controller: string | null;
  docked: boolean;
  moving: boolean;
}

const BUILDERS: Partial<Record<FleetCause, (c: Ctx) => Hypothesis[]>> = {
  hydrogen: ({ bike, controller, moving }) => [
    hypothesis("vazamento", "Vazamento no tanque", [
      bike.facts?.hydrogenPressureDrop === true &&
        forIt(`A pressão caiu de forma anormal${bike.hydrogenPressure !== undefined ? ` e está em ${num(bike.hydrogenPressure)} bar` : ""}.`),
      controller !== null && forIt(`O controlador informa ${controller}.`),
    ]),
    hypothesis("sensor", "Falha no sensor de pressão", [
      controller !== null && against(`O controlador também registrou o defeito: ${controller}.`),
      neutral("Só há uma leitura de pressão, sem outro sensor para comparar."),
    ]),
    hypothesis("consumo", "Consumo alto da célula", [
      bike.hydrogenCurrent !== undefined && neutral(`Corrente da célula em ${num(bike.hydrogenCurrent)} A, sem referência para comparar.`),
      moving && forIt("A bicicleta está em uso, e a célula consome hidrogênio em movimento."),
    ]),
  ],
  "battery-low": ({ bike, controller }) => [
    hypothesis("carga", "Carga acabando durante o uso", [
      forIt(`Bateria em ${bike.batteryPercent}%, abaixo de ${LOW_BATTERY_IN_USE}%.`),
      bike.facts?.loanMinutes !== undefined && forIt(`Em uso há ${bike.facts.loanMinutes} min.`),
    ]),
    hypothesis("defeito", "Defeito na bateria", [
      bike.batteryVoltage !== undefined &&
        bike.batteryCurrent !== undefined &&
        neutral(`Tensão em ${num(bike.batteryVoltage)} V e corrente de ${num(bike.batteryCurrent)} A, sem referência para comparar.`),
      controller !== null ? forIt(`O controlador informa ${controller}.`) : against("O controlador não informa nenhum defeito."),
    ]),
    hypothesis("retirada", "Retirada com carga incompleta", [neutral("A carga no momento da retirada não está registrada.")]),
  ],
  "long-use": ({ bike, docked, moving }) => [
    hypothesis("esquecida", "Esquecida pelo usuário", [
      forIt(`Em uso há ${bike.facts?.loanMinutes} min, acima de ${LONG_USE_MIN} min.`),
      moving && against("A bicicleta segue em movimento, o que indica alguém pedalando."),
    ]),
    hypothesis("passeio", "Passeio longo, sem problema", [
      moving && forIt("A bicicleta segue em movimento."),
      against(`O tempo passa do limite de ${LONG_USE_MIN} min.`),
    ]),
    hypothesis("devolucao", "Devolução não registrada", [
      docked ? forIt("A bicicleta está numa doca.") : against("A bicicleta não está em nenhuma doca."),
    ]),
  ],
  temperature: ({ bike, controller }) => [
    hypothesis("superaquecimento", "Superaquecimento da bateria", [
      forIt(`Temperatura em ${bike.facts?.temperatureC} °C, acima de ${TEMPERATURE_LIMIT_C} °C.`),
      controller !== null && forIt(`O controlador informa ${controller}.`),
    ]),
    hypothesis("sensor", "Defeito no sensor térmico", [neutral("Só há uma leitura de temperatura, sem outro sensor para comparar.")]),
  ],
  "battery-removed": ({ bike, controller }) => [
    hypothesis("retirada", "Retirada indevida", [forIt("A bateria saiu sem nenhum comando da operação.")]),
    hypothesis("encaixe", "Bateria mal encaixada", [
      controller !== null && forIt(`O controlador informa ${controller}.`),
      bike.actuators && neutral(`A trava da bateria consta como ${bike.actuators.batteryLock ? "fechada" : "aberta"}.`),
    ]),
  ],
  "out-of-area": ({ bike, moving }) => [
    hypothesis("indevido", "Uso fora do combinado", [forIt("A bicicleta está fora da área de operação."), moving && forIt("Segue em movimento.")]),
    hypothesis("saida", "Saída temporária da área", [moving && forIt("Em movimento, pode voltar para a área sozinha.")]),
  ],
  speed: ({ bike }) => [
    hypothesis("transporte", "Transportada por outro veículo", [forIt(`Velocidade de ${bike.facts?.speedKmh} km/h, acima de ${SPEED_LIMIT_KMH} km/h.`)]),
    hypothesis("leitura", "Leitura de posição errada", [
      bike.satelliteAvailable === true &&
        bike.navigationFailed === false &&
        against("Na última leitura, o satélite estava disponível e a navegação sem falha."),
    ]),
  ],
  "long-idle": ({ bike, controller }) => [
    hypothesis("defeito", "Defeito que impede o uso", [
      forIt(`Parada fora da doca há ${bike.facts?.idleMinutes} min, acima de ${LONG_IDLE_MIN} min.`),
      controller !== null ? forIt(`O controlador informa ${controller}.`) : against("O controlador não informa nenhum defeito."),
    ]),
    hypothesis("esquecida", "Deixada na rua pelo usuário", [forIt(`Parada fora da doca há ${bike.facts?.idleMinutes} min.`)]),
  ],
};

export function faultHypotheses(bike: StudyBikeSnapshot, cause: FleetCause, stations: readonly StudyStation[]): Hypothesis[] {
  const build = BUILDERS[cause];
  if (!build) return [];
  const controller = bike.faultCode ? `${bike.faultCode.code} (${bike.faultCode.description.toLowerCase()})` : null;
  const docked = stations.some((station) => station.docks.some((dock) => dock.occupied && dock.bikeId === bike.id));
  return build({ bike, controller, docked, moving: Boolean(bike.route && bike.route.length > 1) }).filter((h) => h.evidence.length > 0);
}
