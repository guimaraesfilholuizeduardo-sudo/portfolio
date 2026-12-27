// Lê a planilha de códigos livres: coluna A = SKU (célula amarela = cadastrado), B = processo, C = responsável.
import { strip } from "./py.js";

const AMARELOS_DA_PALETA = [13, 27, 36, 43, 44];

export function amarelo(cor) {
  if (!cor) return false;
  if (cor.indice !== undefined) return AMARELOS_DA_PALETA.includes(cor.indice);
  if (cor.tema !== undefined) return cor.tema === 7 && cor.tom >= -0.5;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(cor.rgb.slice(i, i + 2), 16));
  return r >= 180 && g >= 160 && b <= 110;
}

/** { cadastrados: [{ linha, sku, proc, resp }], livres, porPessoa: Map(nome -> [...]), mapa: Map(sku -> {...}) } */
export async function lerCodigosLivres(livro) {
  const linhas = await livro.ler(livro.guias[livro.ativa], { de: 2, colunas: 3 });
  const cadastrados = [], porPessoa = new Map(), mapa = new Map(), cores = new Map();
  let livres = 0;
  for (const [linha, celulas] of linhas) {
    const [sku, proc, resp] = [0, 1, 2].map((i) => strip(celulas[i]?.texto || ""));
    if (!sku || ["none", "codigo", "código"].includes(sku.toLowerCase())) continue;
    const estilo = celulas[0].estilo;
    if (!cores.has(estilo)) cores.set(estilo, amarelo(livro.corDoFundo(estilo)));
    const cadastrado = cores.get(estilo), item = { linha, sku, proc, resp, cadastrado };
    if (cadastrado) {
      cadastrados.push(item);
      if (resp) { if (!porPessoa.has(resp)) porPessoa.set(resp, []); porPessoa.get(resp).push(item); }
    } else livres++;
    mapa.set(sku, item);
  }
  return { cadastrados, livres, porPessoa, mapa };
}

/** Busca de SKU: os que começam com o termo vêm antes, depois os de linhas mais novas. */
export function buscarSku(mapa, termo) {
  termo = strip(termo).toLowerCase();
  return [...mapa.values()].filter((i) => i.sku.toLowerCase().includes(termo))
    .sort((a, b) => b.sku.toLowerCase().startsWith(termo) - a.sku.toLowerCase().startsWith(termo) || b.linha - a.linha);
}
