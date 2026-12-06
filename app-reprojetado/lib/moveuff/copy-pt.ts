const DICTIONARY: Record<string, string> = {
  "Command palette": "Busca",
  "Type a command or search…": "Buscar bicicleta ou tela…",
  "No results": "Nenhum resultado",
  "Navigate with ↑ ↓": "Navegar com ↑ ↓",
  Select: "Selecionar",
  Close: "Fechar",
  Previous: "Anterior",
  Next: "Próxima",
  Search: "Buscar",
  Clear: "Limpar",
};

export function translatePt(text: string): string {
  return DICTIONARY[text] ?? text;
}
