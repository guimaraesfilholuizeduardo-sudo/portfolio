// Lê planilhas .xlsx/.xlsm (valores e cor de fundo) e corrige células sem mexer no resto do arquivo.
//   const livro = await abrirLivro(bytes)
//   livro.guias  -> [{ nome, parte, oculta }]      livro.ativa -> posição da guia que abre primeiro
//   await livro.ler(guia, { de, ate, colunas })    -> Map(linha -> [célula]); célula = { texto, estilo, formula, conta, numero } ou undefined; conta é o texto da fórmula
//   livro.corDoFundo(estilo)                       -> { rgb } | { indice } | { tema, tom } | null
//   await livro.corrigir(Map(guia -> Map("linha,coluna" -> texto))) -> { bytes, gravadas, comFormula }
import { abrirZip } from "./zip.js";
import { desfazer, escapar, semControle, elementos, elemento, relacoes, simplificar } from "./xml.js";

export const SENHA_OU_ANTIGO = "o arquivo está no formato antigo (.xls) ou tem senha para abrir. No Excel, salve uma cópia como .xlsx, sem senha";

export function numeroDaColuna(letras) {
  let n = 0;
  for (const c of letras.toUpperCase()) n = n * 26 + c.charCodeAt(0) - 64;
  return n;
}
export function letraDaColuna(n) {
  let s = "";
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** Desfaz os códigos _x0041_ do Excel. Caractere de controle, que não aparece na planilha, vira espaço. */
const caracteres = (t) => semControle(desfazer(t).replace(/_x([0-9A-Fa-f]{4})_/g, (_, h) => (/^00[01]/.test(h) && !/^000[9ad]$/i.test(h) ? " " : String.fromCharCode(parseInt(h, 16)))));
/** Um texto que por acaso tenha a forma _x0041_ precisa ser marcado, senão o Excel lê como código de caractere. */
const paraCelula = (t) => escapar(t).replace(/_(?=x[0-9A-Fa-f]{4}_)/g, "_x005F_");
/** Texto de um <si> ou <is>: junta os pedaços formatados e pula a leitura fonética. */
const textoRico = (xml) => [...elementos(xml.replace(/<((?:\w+:)?rPh)\b[\s\S]*?<\/\1>/g, ""), "t")].map((t) => caracteres(t.dentro)).join("");

const DATAS = new Set([14, 15, 16, 17, 22]), HORAS = new Set([18, 19, 20, 21, 45, 46, 47]);
const dois = (n) => String(n).padStart(2, "0");

/** Número como texto: inteiros sem casas; datas em dd/mm/aaaa; formatos só de zeros (00000000) mantêm os zeros da frente. */
function textoDoNumero(cru, id, codigo, desvio) {
  const n = Number(cru);
  if (Number.isNaN(n)) return cru;
  const c = (codigo || "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, "").split(";")[0];
  const data = DATAS.has(id) || (/[dy]/i.test(c) && !/[#0]/.test(c)), hora = HORAS.has(id) || (/[hs]/i.test(c) && !/[#0]/.test(c));
  if (data || hora) {
    const d = new Date(Math.round((n + desvio) * 86400) * 1000 + Date.UTC(1899, 11, 30));
    if (!Number.isNaN(d.getTime())) {
      const h = `${dois(d.getUTCHours())}:${dois(d.getUTCMinutes())}`;
      return data ? `${dois(d.getUTCDate())}/${dois(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}${h === "00:00" ? "" : ` ${h}`}` : h;
    }
  }
  const inteiro = /^-?\d+$/.test(cru) ? BigInt(cru).toString() : Number.isInteger(n) ? BigInt(n).toString() : String(n);
  return /^0{2,}$/.test(c) && /^\d+$/.test(inteiro) ? inteiro.padStart(c.length, "0") : inteiro;
}

const RE_LINHA = /<((?:\w+:)?row)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g;
const RE_CELULA = /<((?:\w+:)?c)(?=[\s/>])([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g;
const atributo = (texto, nome) => new RegExp(`(?:^|\\s)${nome}="([^"]*)"`).exec(texto)?.[1];

export async function abrirLivro(bytes) {
  if (!bytes.length) throw new Error("o arquivo está vazio");
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error(SENHA_OU_ANTIGO);
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error("o arquivo não é uma planilha .xlsx ou .xlsm");
  const zip = abrirZip(bytes);
  const parteDoLivro = [...(await relacoes(zip, "")).values()].find((r) => r.tipo === "officeDocument")?.alvo;
  if (!parteDoLivro || !zip.tem(parteDoLivro) || !/\.xml$/i.test(parteDoLivro)) throw new Error("o arquivo não é uma planilha .xlsx ou .xlsm");
  const xmlLivro = simplificar(await zip.texto(parteDoLivro)), rels = await relacoes(zip, parteDoLivro);
  const parte = async (tipo) => { const r = [...rels.values()].find((x) => x.tipo === tipo); return r && zip.tem(r.alvo) ? simplificar(await zip.texto(r.alvo)) : ""; };
  const desvio = /^(1|true)$/.test(elemento(xmlLivro, "workbookPr")?.atributos.date1904 || "") ? 1462 : 0;

  const folhas = [...elementos(xmlLivro, "sheet")].map(({ atributos: a }) => {
    const id = a[Object.keys(a).find((k) => /:id$/.test(k))], r = rels.get(id);
    return { nome: a.name || "", parte: r?.alvo, planilha: r?.tipo === "worksheet" && zip.tem(r.alvo), oculta: /hidden/i.test(a.state || "") };
  });
  const naFrente = folhas[Number(elemento(xmlLivro, "workbookView")?.atributos.activeTab || 0)];
  const guias = folhas.filter((f) => f.planilha);
  if (!guias.length) throw new Error("não achei nenhuma guia com células no arquivo");

  let textos = null, estilos = null;
  async function carregarTextos() { textos ??= [...elementos(await parte("sharedStrings"), "si")].map((e) => textoRico(e.dentro)); }
  async function carregarEstilos() {
    if (estilos) return;
    const xml = await parte("styles");
    const formatos = new Map([...elementos(elemento(xml, "numFmts")?.dentro || "", "numFmt")].map(({ atributos: a }) => [Number(a.numFmtId), a.formatCode]));
    const fundos = [...elementos(elemento(xml, "fills")?.dentro || "", "fill")].map((f) => {
      const a = elemento(f.dentro, "patternFill") && elemento(f.dentro, "fgColor")?.atributos;
      if (!a) return null;
      if (a.rgb !== undefined) return { rgb: a.rgb.slice(-6).toUpperCase() };
      if (a.indexed !== undefined) return { indice: Number(a.indexed) };
      return a.theme !== undefined ? { tema: Number(a.theme), tom: Number(a.tint || 0) } : null;
    });
    // o alignment fica dentro do xf: basta ler o começo de cada um
    const xfs = [...(elemento(xml, "cellXfs")?.dentro || "").matchAll(/<(?:\w+:)?xf\b([^>]*)>/g)].map((m) => {
      const id = Number(atributo(m[1], "numFmtId") || 0);
      return { id, codigo: formatos.get(id), fundo: fundos[Number(atributo(m[1], "fillId") || 0)] || null };
    });
    estilos = xfs;
  }

  function lerCelula(atrs, dentro) {
    const estilo = Number(atributo(atrs, "s") || 0), tipo = atributo(atrs, "t") || "n", f = /<(?:\w+:)?f\b/.test(dentro) ? elemento(dentro, "f") : null, formula = !!f, conta = f ? desfazer(f.dentro) : "", grupo = f?.atributos.t === "shared" ? f.atributos.si : undefined;
    let texto = "";
    if (tipo === "inlineStr") texto = textoRico(elemento(dentro, "is")?.dentro || "");
    else {
      const v = elemento(dentro, "v")?.dentro ?? "";
      if (v === "" || tipo === "e") texto = "";
      else if (tipo === "s") texto = textos[Number(v)] ?? "";
      else if (tipo === "b") texto = v === "1" ? "VERDADEIRO" : "FALSO";
      else if (tipo === "n") texto = textoDoNumero(v.trim(), estilos[estilo]?.id || 0, estilos[estilo]?.codigo, desvio);
      else texto = caracteres(v);
    }
    return { texto, estilo, formula, conta, grupo, numero: tipo === "n" && texto !== "" };
  }

  return {
    guias,
    ativa: Math.max(0, guias.indexOf(naFrente)),
    zip, xml: { livro: xmlLivro, parte },   // para a aparência das guias (aparencia.js)
    corDoFundo: (estilo) => estilos?.[estilo]?.fundo || null,

    async ler(guia, { de = 1, ate = Infinity, colunas = Infinity } = {}) {
      await Promise.all([carregarTextos(), carregarEstilos()]);
      const xml = simplificar(await zip.texto(guia.parte)), linhas = new Map(), grupos = new Map();
      let n = 0;
      for (const m of xml.matchAll(RE_LINHA)) {
        n = Number(atributo(m[2], "r") || n + 1);
        if (n < de) continue;
        if (n > ate) break;
        const celulas = [];
        let col = 0;
        for (const c of (m[3] || "").matchAll(RE_CELULA)) {
          const ref = atributo(c[2], "r");
          col = ref ? numeroDaColuna(ref.replace(/\d+$/, "")) : col + 1;
          if (col > colunas) break;
          const lida = celulas[col - 1] = lerCelula(c[2], c[3] || "");
          // fórmula repetida: só a primeira célula do grupo traz o texto; nas outras as referências andam junto
          if (lida.grupo !== undefined) { if (lida.conta) grupos.set(lida.grupo, { conta: lida.conta, n, col }); else { const g = grupos.get(lida.grupo); if (g) lida.conta = andarFormula(g.conta, n - g.n, col - g.col); } }
        }
        linhas.set(n, celulas);
      }
      return linhas;
    },

    async corrigir(porGuia) {
      const trocas = new Map(), utf8 = new TextEncoder();
      let gravadas = 0, pedidas = 0, comFormula = 0;
      for (const [guia, celulas] of porGuia) {
        if (!celulas.size) continue;
        pedidas += celulas.size;
        const r = corrigirXml(await zip.texto(guia.parte), celulas);
        gravadas += r.gravadas; comFormula += r.comFormula;
        trocas.set(guia.parte, utf8.encode(r.xml.replace(/^(<\?xml[^>]*encoding=")utf-16"/i, '$1UTF-8"')));
      }
      if (gravadas !== pedidas) throw new Error(`só ${gravadas} de ${pedidas} células foram encontradas na planilha; nada foi gravado`);
      if (trocas.size) trocas.set(parteDoLivro, utf8.encode(recalcularAoAbrir((await zip.texto(parteDoLivro)).replace(/^(<\?xml[^>]*encoding=")utf-16"/i, '$1UTF-8"'))));
      return { bytes: trocas.size ? await zip.regravar(trocas) : bytes, gravadas, comFormula };
    },
  };
}

/** Fórmula copiada "dl" linhas para baixo e "dc" colunas para a direita. O que tem $ fica parado. */
export const andarFormula = (conta, dl, dc) => conta.replace(/('(?:[^']|'')*'!|"[^"]*")|(?<![\w.])(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\w(.])/g, (tudo, fora, fixaC, c, fixaL, l) => (fora ? tudo : `${fixaC}${fixaC ? c : letraDaColuna(numeroDaColuna(c) + dc)}${fixaL}${fixaL ? l : Number(l) + dl}`));

/** Pede ao Excel para refazer as contas ao abrir. Sem isso, o número de letras e as cópias entre guias mostrariam o valor de antes da correção. */
export function recalcularAoAbrir(xml) {
  const calc = /<((?:\w+:)?calcPr)\b([^>]*?)\/?>/.exec(xml);
  if (calc) return xml.replace(calc[0], () => `<${calc[1]}${calc[2].replace(/\s+fullCalcOnLoad="[^"]*"/, "")} fullCalcOnLoad="1"${calc[0].endsWith("/>") ? "/" : ""}>`);
  for (const antes of ["definedNames", "externalReferences", "functionGroups", "sheets"]) {
    const fim = new RegExp(`</(\\w+:)?${antes}\\s*>`).exec(xml);
    if (fim) return xml.slice(0, fim.index + fim[0].length) + `<${fim[1] || ""}calcPr fullCalcOnLoad="1"/>` + xml.slice(fim.index + fim[0].length);
  }
  return xml;
}

/** Troca ou cria células no XML de uma guia: Map("linha,coluna" -> texto). Estilo e fórmula de cada célula continuam. */
export function corrigirXml(xml, celulas) {
  const porLinha = new Map();
  for (const [lugar, texto] of celulas) {
    const [l, c] = lugar.split(",").map(Number);
    if (!porLinha.has(l)) porLinha.set(l, new Map());
    porLinha.get(l).set(c, texto);
  }
  let gravadas = 0, comFormula = 0;
  const saida = xml.replace(/<((?:\w+:)?row)\b[^>]*?\sr="(\d+)"[^>]*?(?:\/>|>[\s\S]*?<\/\1>)/g, (linha, _, n) => {
    const valores = porLinha.get(Number(n));
    if (!valores) return linha;
    porLinha.delete(Number(n));
    gravadas += valores.size;
    const r = corrigirLinha(linha, Number(n), valores);
    comFormula += r.comFormula;
    return r.xml;
  });
  return { xml: saida, gravadas, comFormula };
}

function corrigirLinha(xml, linha, valores) {
  const p = /^<(\w+:)?row/.exec(xml)[1] || "", fecha = `</${p}row>`;
  const achadas = [...xml.matchAll(new RegExp(`<${p}c\\b([^>]*?\\sr="([A-Z]+)\\d+"[^>]*?)(?:/>|>([\\s\\S]*?)</${p}c>)`, "g"))];
  if (achadas.length !== [...xml.matchAll(new RegExp(`<${p}c(?=[\\s/>])`, "g"))].length) throw new Error(`a linha ${linha} tem células sem endereço; nada foi gravado`);
  const faltam = new Map([...valores].sort((a, b) => a[0] - b[0])), partes = [];
  let fim = 0, comFormula = 0;
  if (!achadas.length && xml.endsWith("/>")) xml = `${xml.slice(0, -2)}>${fecha}`;
  const novas = (antes) => {
    for (const [col, texto] of faltam) {
      if (col >= antes) break;
      partes.push(`<${p}c r="${letraDaColuna(col)}${linha}" t="str"><${p}v>${paraCelula(texto)}</${p}v></${p}c>`);
      faltam.delete(col);
    }
  };
  for (const m of achadas) {
    const col = numeroDaColuna(m[2]);
    partes.push(xml.slice(fim, m.index));
    novas(col);
    fim = m.index + m[0].length;
    if (!faltam.has(col)) { partes.push(m[0]); continue; }
    const atrs = m[1].replace(/\s+t="[^"]*"/g, "").trimEnd();
    const formula = new RegExp(`<${p}f\\b[^>]*?(?:/>|>[\\s\\S]*?</${p}f>)`).exec(m[3] || "")?.[0] || "";
    if (formula) comFormula++;
    partes.push(`<${p}c${atrs} t="str">${formula}<${p}v>${paraCelula(faltam.get(col))}</${p}v></${p}c>`);
    faltam.delete(col);
  }
  let resto = xml.slice(fim);
  if (faltam.size) {
    const corte = resto.lastIndexOf(fecha);
    partes.push(resto.slice(0, corte));
    novas(Infinity);
    resto = resto.slice(corte);
  }
  return { xml: partes.join("") + resto, comFormula };
}
