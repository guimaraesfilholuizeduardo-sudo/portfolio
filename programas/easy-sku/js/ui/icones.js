// Ícones de traço, desenhados em uma grade de 24 por 24. Seguem a cor do texto.
const TRACOS = {
  ficha: "M5 4h14v16H5zM5 9h14M9.5 9v11M12.5 14.5l1.6 1.6 2.9-3.2",
  texto: "M4 6h16M4 11h16M4 16h9M17 15v5M14.5 17.5h5",
  codigo: "M4 6v12M8 6v12M11 6v12M15 6v12M17.5 6v12M20.5 6v12",
  etiqueta: "M4 4h8l8.5 8.5-8 8L4 12zM8.3 8.3h.01",
  grafico: "M4 20h16M7 20v-6M12 20V9M17 20V5",
  planilha: "M4 5h16v14H4zM4 9.7h16M4 14.3h16M9.5 5v14M15 5v14",
  seta: "M5 12h14M13 6l6 6-6 6",
  pasta: "M20.5 11V7.5H12L10 5H3.5v14H11M16.5 13.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18.7 18.7 21 21",
  alerta: "M6 3.5h8l4.5 4.5v12.5H6zM12 9.5v4.5M12 17h.01",
  macro: "M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5M13.5 5l-3 14",
  ajustes: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM9 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z",
  lua: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z",
  sol: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4",
  tela: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  tocar: "M8 5.5v13l10.5-6.5z",
  pausa: "M8.5 5.5v13M15.5 5.5v13",
  repetir: "M5 12a7 7 0 1 0 2.3-5.2M7.5 3v4h4",
  anterior: "M14.5 6l-6 6 6 6",
  proxima: "M9.5 6l6 6-6 6",
  menu: "M4 7h16M4 12h16M4 17h16",
};
export function icone(nome) {
  const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", class: "icone", "aria-hidden": "true" })) s.setAttribute(k, v);
  p.setAttribute("d", TRACOS[nome]);
  s.append(p);
  return s;
}
