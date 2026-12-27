// Relatório das semanas em Excel. completo = com painel, gráficos e a guia de processos.
import { criarXlsx } from "./xlsx.js";
import { letraDaColuna } from "./livro.js";
import { contarProcessos, nomeDaSemana } from "./ciclos.js";
import { ddmmaaaa, dataHora } from "./datas.js";

const FUNDOS = { escuro: "1A2235", medio: "202D42", azul: "26354E", faixa: "0D1B2A", par: "1E2D44", impar: "1A2640", forte: "2A3F5F", soma: "0D2040" };
const OURO = "FBBF24", ROXO = "C084FC", TEXTO = "DCE8F5", SUAVE = "7D9AB8", APAGADO = "4A6280", BORDA = "354D6E";

const cel = (v, fundo, { negrito = false, cor = TEXTO, h = "center" } = {}) => ({ v, e: { negrito, cor, tamanho: 9, letra: "Consolas", fundo: FUNDOS[fundo], borda: BORDA, h } });
const conta = (n, fundo, cor, zero = TEXTO) => cel(n, n ? "forte" : fundo, { negrito: !!n, cor: n ? cor : zero });
const titulos = (nomes, fundo, tamanho = 10) => nomes.map((v) => ({ v, e: { negrito: true, cor: "FFFFFF", tamanho, letra: "Segoe UI", fundo: FUNDOS[fundo], borda: BORDA, h: "center" } }));
const faixa = (v, cor, tamanho, negrito = false) => ({ v, e: { negrito, cor, tamanho, letra: "Segoe UI", fundo: FUNDOS.faixa, h: "center" } });
const listra = (linha) => (linha % 2 ? "impar" : "par");
const data = (e) => (e.aprox ? `${e.date} (aprox.)` : e.date || "");
const registro = (e, f) => [cel(data(e), f), cel(e.sku || "", f, { cor: OURO }), cel(e.resp || "", f, { h: "left" }), cel(e.proc || "", f, { h: "left" })];

function painel(ciclos, procs, nomeApp, agora) {
  const linhas = [[faixa(`${nomeApp}  ·  PAINEL DE CADASTROS`, OURO, 14, true)],
    [faixa(`Gerado em: ${dataHora(agora)}  ·  ${ciclos.length} semana(s)  ·  ${procs.total} SKUs no total`, SUAVE, 9)], [], titulos(["DATA", "SEMANA", "SKUs CADASTRADOS"], "medio", 9)];
  const mesclas = ["A1:N1", "A2:N2"], graficos = [], dias = new Map();
  for (const c of ciclos) for (const e of c.entries || []) if (e.date) {
    const d = dias.get(e.date) || { n: 0, semana: nomeDaSemana(c) };
    d.n++; dias.set(e.date, d);
  }
  for (const d of [...dias.keys()].sort()) {
    const f = listra(linhas.length + 1);
    linhas.push([cel(ddmmaaaa(d), f), cel(dias.get(d).semana, f), conta(dias.get(d).n, f, OURO, SUAVE)]);
  }
  const barras = (topo, extra) => { const n = linhas.length; graficos.push({ em: [5, topo], largura: 22, altura: 14, categorias: [1, topo + 1, n], valores: [3, topo + 1, n], nomeSerie: [3, topo], ...extra }); };
  if (dias.size) barras(4, { titulo: "SKUs cadastrados por dia", tituloValores: "Quantidade", tituloCategorias: "Data", cor: "2A6FDB", contorno: "1A4FA8" });
  const tabela = (titulo, nome, cor, contar, extra) => {
    // cada bloco começa abaixo do gráfico anterior, para um não cobrir o outro
    const fimDoAnterior = graficos.length ? graficos.at(-1).em[1] + Math.ceil(graficos.at(-1).altura / 0.53) : 0;
    do linhas.push([]); while (linhas.length < fimDoAnterior);
    linhas.push([faixa(titulo, cor, 11, true)]);
    mesclas.push(`A${linhas.length}:C${linhas.length}`);
    linhas.push(titulos(["SEMANA", "INÍCIO", nome], "azul", 9));
    const topo = linhas.length;
    for (const c of ciclos) {
      const f = listra(linhas.length + 1);
      linhas.push([cel(`Semana ${c.cycle_num ?? "?"}`, f, { negrito: true }), cel(c.start || "", f), conta(contar(c), f, cor, SUAVE)]);
    }
    if (ciclos.length) barras(topo, { deitado: true, cor, altura: Math.max(8, ciclos.length * 1.1), tituloCategorias: "Semana", ...extra });
  };
  tabela("COMPARATIVO POR SEMANA", "TOTAL SKUs", OURO, (c) => (c.entries || []).length, { titulo: "Total de SKUs por semana", tituloValores: "SKUs cadastrados", contorno: "B45309" });
  const unicos = new Map(procs.semanas.map((s, i) => [s, procs.unicosPorSemana[i]]));
  tabela("PROCESSOS ÚNICOS POR SEMANA", "PROC. ÚNICOS", ROXO, (c) => unicos.get(nomeDaSemana(c)) || 0, { titulo: "Processos únicos por semana", tituloValores: "Processos únicos ativos", contorno: "7C3AED" });
  return { nome: "PAINEL", linhas, larguras: [14, 12, 20], alturas: { 1: 32, 2: 18 }, congelar: "A3", semGrade: true, mesclas, graficos };
}

function processos(procs) {
  const linhas = [titulos(["PROCESSO", "SEM. ATIVAS", "TOTAL SKUs", ...procs.semanas], "azul")];
  for (const p of procs.linhas) {
    const f = listra(linhas.length + 1);
    linhas.push([cel(p.processo, f, { h: "left" }), cel(p.ativas, f, { cor: SUAVE }), cel(p.total, "forte", { negrito: true, cor: OURO }), ...p.porSemana.map((n) => cel(n || "", f, { cor: n ? OURO : APAGADO }))]);
  }
  const ultima = linhas.length, soma = (v, extra) => cel(v, "soma", { negrito: true, cor: OURO, ...extra });
  linhas.push([soma("PROCESSOS ÚNICOS / SEMANA", { h: "left" }), soma(`${procs.linhas.length} no total`), soma(procs.total), ...procs.unicosPorSemana.map((n) => soma(n, n ? {} : { cor: APAGADO }))]);
  const n = procs.semanas.length;
  return { nome: "PROCESSOS POR SEMANA", linhas, larguras: [30, 14, 14, ...procs.semanas.map(() => 10)], alturas: { 1: 24 }, semGrade: true, filtro: `A1:${letraDaColuna(3 + n)}${ultima}`,
    graficos: [{ em: [5 + n, 2], largura: 24, altura: Math.max(8, procs.linhas.length * 1.1), deitado: true, titulo: "Semanas em que cada processo esteve ativo", tituloCategorias: "Processo", tituloValores: "Semanas ativas",
      categorias: [1, 2, ultima], valores: [2, 2, ultima], nomeSerie: [2, 1], cor: OURO, contorno: "B45309" }] };
}

export function abasDoRelatorio(ciclos, completo, nomeApp = "Easy SKU", agora = new Date()) {
  const procs = contarProcessos(ciclos), unicos = new Map(procs.semanas.map((s, i) => [s, procs.unicosPorSemana[i]]));
  const guia = (nome, cabeca, fundo, larguras, linhas, altura = 24) => ({ nome, linhas: [titulos(cabeca, fundo), ...linhas.map((l, i) => l(listra(i + 2)))], larguras, alturas: { 1: altura }, semGrade: true });
  const resumo = guia("RESUMO", ["SEMANA", "INÍCIO", "FIM / SITUAÇÃO", "TOTAL SKUs", "PROCESSOS ÚNICOS"], "escuro", [14, 14, 18, 14, 18], ciclos.map((c) => (f) => [
    cel(`Semana ${c.cycle_num ?? "?"}`, f, { negrito: true }), cel(c.start || "", f), cel(c.end || "", f), conta((c.entries || []).length, f, OURO), conta(unicos.get(nomeDaSemana(c)) || 0, f, ROXO)]));
  const todos = ciclos.flatMap((c) => (c.entries || []).map((e) => (f) => [cel(`Semana ${c.cycle_num ?? "?"}`, f, { negrito: true }), cel(c.start || "", f), ...registro(e, f)]));
  const detalhe = guia("DETALHE COMPLETO", ["SEMANA", "INÍCIO DA SEMANA", "DATA CADASTRO", "SKU", "RESPONSÁVEL", "PROCESSO"], "medio", [14, 18, 20, 14, 24, 20], todos);
  detalhe.filtro = `A1:F${todos.length + 1}`;
  const semanas = ciclos.map((c) => {
    const itens = c.entries || [];
    return { ...guia(`${nomeDaSemana(c)} (${c.start || ""})`, ["DATA", "SKU", "RESPONSÁVEL", "PROCESSO"], "azul", [20, 14, 24, 20], itens.map((e) => (f) => registro(e, f)), 22), ...(itens.length ? { filtro: `A1:D${itens.length + 1}` } : {}) };
  });
  return [...(completo ? [painel(ciclos, procs, nomeApp, agora)] : []), resumo, detalhe, ...semanas, ...(completo && procs.linhas.length ? [processos(procs)] : [])];
}

export const relatorioExcel = (ciclos, completo, nomeApp) => criarXlsx(abasDoRelatorio(ciclos, completo, nomeApp));
