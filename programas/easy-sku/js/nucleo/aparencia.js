// Aparência de uma guia, para mostrar a planilha na tela: larguras, colunas ocultas, células mescladas, cores, links entre guias e formato dos números.
//   const a = await aparencia(livro, guia)
//   a.largura(col) em pixels, a.altura(linha), a.oculta(col), a.linhaOculta(linha), a.mesclas, a.congelar, a.links (Map "A1" -> nome da guia)
//   a.estilo(celula.estilo) -> { fundo, cor, negrito, tamanho, h, quebra }      a.mostrar(celula) -> texto como o Excel mostra
import { atributos, elemento, elementos, simplificar } from "./xml.js";
import { numeroDaColuna } from "./livro.js";

const POR_LETRA = 7.2, ALTURA = 20, PONTO_EM_PX = 4 / 3;
const FORMATOS = { 1: "0", 2: "0.00", 3: "#,##0", 4: "#,##0.00", 9: "0%", 10: "0.00%" };
const guardados = new WeakMap();

/** "B3:D4" -> { l, c, l2, c2 } */
export function intervalo(ref) {
  const [a, b = a] = ref.replace(/\$/g, "").split(":").map((r) => /^([A-Z]+)(\d+)$/.exec(r));
  return a && b ? { l: Number(a[2]), c: numeroDaColuna(a[1]), l2: Number(b[2]), c2: numeroDaColuna(b[1]) } : null;
}

/** Clareia (tom maior que zero) ou escurece uma cor do tema, como o Excel faz. */
const tingir = (cor, tom) => (tom ? [0, 2, 4].map((i) => { const v = parseInt(cor.slice(i, i + 2), 16); return Math.round(tom > 0 ? v + (255 - v) * tom : v * (1 + tom)).toString(16).padStart(2, "0"); }).join("") : cor);

async function estilosDe(livro) {
  if (guardados.has(livro)) return guardados.get(livro);
  const xml = await livro.xml.parte("styles"), tema = elemento(await livro.xml.parte("theme"), "clrScheme")?.dentro || "";
  const doTema = ["lt1", "dk1", "lt2", "dk2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6"].map((n) => /(?:lastClr|srgbClr val)="([0-9A-Fa-f]{6})"/.exec(elemento(tema, n)?.dentro || "")?.[1] || (n[0] === "l" ? "FFFFFF" : "000000"));
  const cor = (a) => (!a ? null : a.rgb ? a.rgb.slice(-6) : a.theme !== undefined && doTema[a.theme] ? tingir(doTema[a.theme], Number(a.tint || 0)) : null);
  const lista = (pai, nome) => [...elementos(elemento(xml, pai)?.dentro || "", nome)];
  const fontes = lista("fonts", "font").map((f) => ({ negrito: /<(?:\w+:)?b(?:\s+val="1")?\s*\/>/.test(f.dentro), tamanho: Number(elemento(f.dentro, "sz")?.atributos.val || 11), cor: cor(elemento(f.dentro, "color")?.atributos) }));
  const fundos = lista("fills", "fill").map((f) => (/patternType="solid"/.test(f.dentro) ? cor(elemento(f.dentro, "fgColor")?.atributos) : null));
  const formatos = new Map(lista("numFmts", "numFmt").map(({ atributos: a }) => [Number(a.numFmtId), a.formatCode]));
  const xfs = [...(elemento(xml, "cellXfs")?.dentro || "").matchAll(/<(?:\w+:)?xf\b([^>]*?)(\/>|>([\s\S]*?)<\/(?:\w+:)?xf>)/g)].map((m) => {
    const a = atributos(m[1]), al = elemento(m[3] || "", "alignment")?.atributos || {}, id = Number(a.numFmtId || 0);
    return { ...fontes[Number(a.fontId || 0)], fundo: fundos[Number(a.fillId || 0)] || null, h: al.horizontal || "", quebra: /^(1|true)$/.test(al.wrapText || ""), formato: formatos.get(id) || FORMATOS[id] || "" };
  });
  guardados.set(livro, xfs);
  return xfs;
}

/** Número como aparece na planilha, em português. */
export function numeroNaTela(n, formato) {
  const c = formato.replace(/"[^"]*"|\[[^\]]*\]|\\.|_./g, "").split(";")[0], casas = /\.(0+)/.exec(c)?.[1].length || 0;
  if (c.includes("%")) return `${(n * 100).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
  if (/[0#]/.test(c)) return (/R\$/.test(formato) ? "R$ " : "") + n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: c.includes(",") });
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 9, useGrouping: false });
}

export async function aparencia(livro, guia) {
  const xml = simplificar(await livro.zip.texto(guia.parte)), estilos = await estilosDe(livro), corpo = xml.search(/<(?:\w+:)?sheetData\b/), alto = xml.slice(0, corpo), fim = xml.slice(Math.max(0, xml.search(/<\/(?:\w+:)?sheetData>/)));
  const cols = [...elementos(elemento(alto, "cols")?.dentro || "", "col")].map(({ atributos: a }) => ({ de: Number(a.min), ate: Number(a.max), w: Number(a.width || 0), oculta: /^(1|true)$/.test(a.hidden || "") }));
  const padrao = elemento(alto, "sheetFormatPr")?.atributos || {}, larguraPadrao = Number(padrao.defaultColWidth || 9.14), daColuna = (c) => cols.find((x) => c >= x.de && c <= x.ate);
  const linhas = new Map([...xml.matchAll(/<(?:\w+:)?row\b([^>]*)>/g)].map((m) => { const a = atributos(m[1]); return [Number(a.r), { alta: a.ht && Number(a.ht), oculta: /^(1|true)$/.test(a.hidden || "") }]; }));
  const painel = elemento(alto, "pane")?.atributos;
  return {
    largura: (c) => Math.max(14, Math.round((daColuna(c)?.w || larguraPadrao) * POR_LETRA) + 5),
    altura: (l) => Math.round((linhas.get(l)?.alta || Number(padrao.defaultRowHeight || 15)) * PONTO_EM_PX) || ALTURA,
    oculta: (c) => !!daColuna(c)?.oculta,
    linhaOculta: (l) => !!linhas.get(l)?.oculta,
    mesclas: [...elementos(elemento(fim, "mergeCells")?.dentro || "", "mergeCell")].map((m) => intervalo(m.atributos.ref || "")).filter(Boolean),
    congelar: painel && /^frozen/.test(painel.state || "") ? { linhas: Number(painel.ySplit || 0), colunas: Number(painel.xSplit || 0) } : { linhas: 0, colunas: 0 },
    links: new Map([...elementos(elemento(fim, "hyperlinks")?.dentro || "", "hyperlink")].flatMap(({ atributos: a }) => { const alvo = /^'?(.+?)'?!/.exec(a.location || "")?.[1]; return alvo ? [[a.ref.split(":")[0], alvo.replace(/''/g, "'")]] : []; })),
    estilo: (s) => estilos[s] || {},
    mostrar: (celula) => (!celula ? "" : celula.numero && celula.texto !== "" && !Number.isNaN(Number(celula.texto)) ? numeroNaTela(Number(celula.texto), estilos[celula.estilo]?.formato || "") : celula.texto),
  };
}

/** Refaz as contas simples que leem uma célula corrigida: NÚM.CARACT(E7), =E7 e =SE(E7="";"";E7). As outras ficam para o Excel, que recalcula ao abrir. */
export function refazerConta(conta, texto) {
  const ref = "((?:'(?:[^']|'')+'|[\\p{L}\\w.]+)!)?\\$?([A-Z]{1,3})\\$?(\\d+)", ler = (m) => texto(m[1] ? m[1].slice(0, -1).replace(/^'|'$/g, "").replace(/''/g, "'") : null, m[2], Number(m[3]));
  const tamanho = new RegExp(`^\\s*LEN\\(${ref}\\)\\s*$`, "u").exec(conta), igual = new RegExp(`^\\s*${ref}\\s*$`, "u").exec(conta), se = new RegExp(`^\\s*IF\\((.+)="","",(.+)\\)\\s*$`, "u").exec(conta);
  if (tamanho) return String([...ler(tamanho)].length);
  if (igual) return ler(igual);
  return se && se[1] === se[2] ? refazerConta(se[1], texto) : null;
}
