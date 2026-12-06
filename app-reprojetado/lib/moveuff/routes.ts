export function routeTargetFor(pathname: string): string | undefined {
  if (pathname === "/dashboard") return "route-overview";
  if (pathname === "/dashboard/monitoramento") return "route-monitoring";
  if (pathname === "/mapa") return "route-map";
  if (pathname === "/dashboard/logs") return "route-logs";
  if (pathname === "/operacao") return "route-operation";
  if (pathname === "/estacoes") return "route-stations";
  if (pathname === "/frota") return "route-fleet";
  if (pathname === "/chamados") return "route-calls";
  if (pathname === "/relatos") return "route-reports";
  if (pathname === "/mensagens") return "route-messages";
  if (pathname === "/registro") return "route-logs";
  if (pathname === "/regras") return "route-rules";
  if (pathname === "/gestao") return "route-management";
  if (pathname === "/preferencias") return "route-preferences";
  const bike = /^\/bicicleta\/([^/]+)$/.exec(pathname);
  if (bike) return `route-bike-${bike[1]}`;
  return undefined;
}
