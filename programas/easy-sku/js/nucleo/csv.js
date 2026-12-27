// Lê e escreve CSV com as mesmas regras do módulo csv do Python.
//   lerCsv(bytes)              -> [[texto]]  (codificação e separador detectados)
//   montarCsv(titulos, linhas) -> Blob em UTF-8 com ";" (o Excel em português abre direto)

export function decodificar(bytes) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }   // o TextDecoder já tira a marca do começo (BOM)
  catch { return new TextDecoder("windows-1252").decode(bytes); }           // CSV salvo pelo Excel no Windows
}

const contar = (texto, c) => texto.split(c).length - 1;

export function lerCsv(bytes) {
  return linhasDoCsv(decodificar(bytes));
}

export function linhasDoCsv(texto) {
  const amostra = texto.slice(0, 16384);
  const sep = contar(amostra, ";") >= contar(amostra, ",") ? ";" : ",";
  const linhas = [];
  let linha = [], campo = "", estado = "inicio", vazia = true;
  const fecharCampo = () => { linha.push(campo); campo = ""; estado = "inicio"; vazia = false; };
  const fecharLinha = () => {
    if (!vazia || estado !== "inicio" || campo) linha.push(campo);
    linhas.push(linha);
    linha = []; campo = ""; estado = "inicio"; vazia = true;
  };
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (estado === "aspas") { if (c === '"') estado = "saiu"; else campo += c; continue; }
    if (c === "\r" || c === "\n") { if (c === "\r" && texto[i + 1] === "\n") i++; fecharLinha(); continue; }
    if (c === sep) { fecharCampo(); continue; }
    if (c === '"' && estado === "inicio") { estado = "aspas"; continue; }
    if (c === '"' && estado === "saiu") { campo += '"'; estado = "aspas"; continue; }
    campo += c;
    estado = "campo";
  }
  if (!vazia || estado !== "inicio" || campo) fecharLinha();
  return linhas;
}

const celula = (v) => { const t = String(v ?? ""); return /[";\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t; };
/** Texto que o Excel leria como fórmula ganha um apóstrofo; números negativos ficam como estão. */
const semFormula = (v) => (typeof v === "string" && /^[=+\-@\t\r]/.test(v) && !/^[-+]?\d+([.,]\d+)?$/.test(v) ? `'${v}` : v);

export function textoCsv(titulos, linhas) {
  return [titulos, ...linhas].map((l) => l.map((v) => celula(semFormula(v))).join(";") + "\r\n").join("");
}

export const montarCsv = (titulos, linhas) => new Blob(["\ufeff" + textoCsv(titulos, linhas)], { type: "text/csv;charset=utf-8" });
