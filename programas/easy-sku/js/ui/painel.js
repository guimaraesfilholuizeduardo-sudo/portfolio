// Painel de cadastros: os números do dia, da semana e do mês, a previsão e os gráficos. Usado no programa e na apresentação.
import { el, plural } from "./dom.js";
import { colunas, barras } from "./grafico.js";
import { resumir } from "../nucleo/resumo.js";
import { contarProcessos, nomeDaSemana, periodo } from "../nucleo/ciclos.js";
import { ddmm } from "../nucleo/datas.js";
import { umaCasa } from "../nucleo/py.js";

const numero = (n) => n.toLocaleString("pt-BR"), casa = (n) => umaCasa(n).toLocaleString("pt-BR");
export const contaDaPrevisao = (r) => (r.cedo ? `Ainda é o dia ${r.dia} da semana, cedo para medir o ritmo. ${r.previsao === null ? "A previsão aparece a partir do dia 3." : `Por enquanto a previsão usa a média ${r.fechadas === 1 ? "da semana completa" : `das ${r.fechadas} semanas completas`}, e a partir do dia 3 usa o ritmo desta semana.`}`
  : r.previsao === null ? "" : `${plural(r.semana, "SKU", "SKUs")} em ${plural(r.dia, "dia", "dias")} ${r.semana === 1 ? "dá" : "dão"} ${casa(r.semana / r.dia)} por dia. Nesse ritmo, a semana de 7 dias fecha com ${numero(r.previsao)}.`);

/** seletor: controle que troca SKUs por processos no gráfico das semanas (opcional). */
export function criarPainel({ seletor = null, titulos = "h2" } = {}) {
  let ultimo = null;
  const cartao = (nome, classe = "") => { const n = el("dd.valor-grande", {}, "0"), sub = el("dd.sub", {}); return { n, sub, raiz: el("div" + classe, {}, el("dt", {}, nome), n, sub) }; };
  const hoje = cartao("Hoje", ".do-dia"), semana = cartao("Nesta semana"), mes = cartao("Neste mês"), previsao = cartao("Previsão da semana");
  const area = () => el("div.area-grafico"), semanas = area(), dias = area(), pessoas = area(), conta = el("p.conta-previsao"), resumo = el("p.suave");
  const quadro = (titulo, controle, ...dentro) => el("section.quadro.pilha", {}, el("div.linha.entre", {}, el(titulos, {}, titulo), controle), ...dentro);
  const raiz = el("div.painel-geral", {}, el("dl.numeros-do-painel", {}, hoje.raiz, semana.raiz, mes.raiz, previsao.raiz), conta,
    quadro("Cadastros por semana", seletor, resumo, semanas), el("div.dupla", {}, quadro("Últimos 14 dias", null, dias), quadro("Por responsável", null, pessoas)));

  function graficos() {
    if (!ultimo || !semanas.clientWidth) return;
    const { ciclos, r, modo } = ultimo, todas = ciclos.todas(), procs = contarProcessos(todas), unicos = new Map(procs.semanas.map((s, i) => [s, procs.unicosPorSemana[i]])), skus = modo === "skus";
    const itens = todas.map((c, i) => {
      const [de, ate] = periodo(c), valor = skus ? (c.entries || []).length : unicos.get(nomeDaSemana(c)) || 0, previsto = skus && ciclos.iniciado && i === todas.length - 1 && r.previsao > valor ? r.previsao : 0;
      return { rotulo: de, sub: ate, valor, previsto, dica: previsto ? `${de} a ${ate}: ${valor} SKUs até agora, previsão de ${previsto}` : "" };
    });
    const soma = itens.reduce((n, i) => n + i.valor, 0);
    resumo.textContent = `${skus ? plural(soma, "SKU", "SKUs") : plural(procs.linhas.length, "processo diferente", "processos diferentes")} em ${plural(itens.length, "semana", "semanas")}.${itens.at(-1)?.previsto ? " O pontilhado é a previsão da semana atual." : ""}`;
    semanas.innerHTML = colunas({ itens, unidade: skus ? "SKUs" : "processos", titulo: "Cadastros por semana", largura: Math.max(semanas.clientWidth, itens.length * 52), altura: 250 });
    semanas.scrollLeft = semanas.scrollWidth;
    dias.innerHTML = colunas({ itens: r.dias.map((d) => ({ rotulo: ddmm(d.dia), valor: d.total })), unidade: "SKUs", titulo: "SKUs por dia", largura: Math.max(300, dias.clientWidth), altura: 220 });
    const porPessoa = new Map();
    for (const c of todas) for (const e of c.entries || []) { const nome = e.resp || "Sem responsável"; porPessoa.set(nome, (porPessoa.get(nome) || 0) + 1); }
    const lista = [...porPessoa].map(([rotulo, valor]) => ({ rotulo, valor })).sort((a, b) => b.valor - a.valor).slice(0, 7);
    pessoas.innerHTML = lista.length ? barras({ itens: lista, unidade: "SKUs", titulo: "SKUs por responsável", largura: Math.max(280, pessoas.clientWidth) }) : "";
  }
  function mostrar(ciclos, modo = "skus", agora = new Date()) {
    const r = resumir(ciclos, agora);
    ultimo = { ciclos, r, modo };
    hoje.n.textContent = numero(r.hoje); hoje.sub.textContent = `ontem ${r.ontem === 1 ? "foi" : "foram"} ${numero(r.ontem)}`;
    semana.n.textContent = numero(r.semana); semana.sub.textContent = r.vencida ? "a semana venceu, leia a planilha" : r.dia ? `dia ${r.dia} de 7` : "ainda não começou";
    mes.n.textContent = numero(r.mes); mes.sub.textContent = r.mesAprox ? `${numero(r.mesAprox)} com data aproximada` : agora.toLocaleDateString("pt-BR", { month: "long" });
    previsao.n.textContent = r.previsao === null ? "-" : numero(r.previsao); previsao.sub.textContent = r.cedo && r.previsao !== null ? "pela média das semanas" : r.media === null ? "sem semanas fechadas para comparar" : `a média é ${casa(r.media)}`;
    conta.textContent = contaDaPrevisao(r) || "A previsão aparece depois do primeiro cadastro da semana.";
    graficos();
  }
  let vista = 0;
  new ResizeObserver(() => { if (semanas.clientWidth && semanas.clientWidth !== vista) { vista = semanas.clientWidth; graficos(); } }).observe(semanas);
  return { raiz, mostrar };
}
