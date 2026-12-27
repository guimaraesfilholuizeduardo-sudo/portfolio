// Painel das semanas em um único arquivo .html, que abre sem internet: números, gráficos e a tabela com busca, ordem e páginas.
import { colunas, barras, ligarDicas } from "../ui/grafico.js";
import { contarProcessos, nomeDaSemana, periodo } from "./ciclos.js";
import { ddmm, ddmmaaaa, dataHora } from "./datas.js";
import { escapar } from "./xml.js";
import { umaCasa } from "./py.js";

const contar = (lista) => { const m = new Map(); for (const v of lista) m.set(v, (m.get(v) || 0) + 1); return m; };

export function dadosDoPainel(ciclos) {
  const registros = ciclos.flatMap((c) => (c.entries || []).map((e) => ({ semana: c.cycle_num ?? "?", ...e })));
  const semanas = ciclos.map((c) => { const [de, ate] = periodo(c); return { rotulo: nomeDaSemana(c), valor: (c.entries || []).length, dica: `${nomeDaSemana(c)}, de ${de} a ${ate}: ${(c.entries || []).length} SKUs` }; });
  const dias = [...contar(registros.map((r) => r.date).filter(Boolean))].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([d, valor]) => ({ rotulo: ddmm(d) || d, valor }));
  const pessoas = [...contar(registros.map((r) => r.resp || "Sem responsável"))].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([rotulo, valor]) => ({ rotulo, valor }));
  const procs = contarProcessos(ciclos), melhor = semanas.reduce((a, b) => (b.valor > a.valor ? b : a), semanas[0]);
  return { semanas, dias, pessoas, procs, processos: procs.semanas.map((rotulo, i) => ({ rotulo, valor: procs.unicosPorSemana[i] })),
    linhas: registros.map((r) => [`Semana ${r.semana}`, r.date ? ddmmaaaa(r.date) + (r.aprox ? " (aprox.)" : "") : "", r.sku || "", r.resp || "", r.proc || "", r.date || ""]),
    total: registros.length, media: umaCasa(registros.length / ciclos.length), melhor };
}

const CSS = `:root{--fundo:#eef1f6;--papel:#fff;--tinta:#16213a;--suave:#51607a;--linha:#dce2ec;--barra:#2a6fdb;--pico:#174ea6}
@media(prefers-color-scheme:dark){:root{--fundo:#0f1626;--papel:#182238;--tinta:#eef2fa;--suave:#a7b4cb;--linha:#2c3a55;--barra:#5b93f0;--pico:#9dc0ff}}
*{box-sizing:border-box}body{margin:0;background:var(--fundo);color:var(--tinta);font:15px/1.45 system-ui,sans-serif}main{max-width:1180px;margin:auto;padding:28px 20px 60px}
h1{margin:0;font-size:30px;letter-spacing:-.02em}h2{margin:0 0 12px;font-size:17px}p{margin:4px 0 22px;color:var(--suave)}section{background:var(--papel);border:1px solid var(--linha);border-radius:6px;padding:18px;overflow-x:auto;min-width:0}
.numeros{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));background:var(--papel);border:1px solid var(--linha);border-radius:6px;margin:0 0 16px}.numeros div{padding:14px 18px}.numeros dt{color:var(--suave);font-size:13px}.numeros dd{margin:0;font-size:24px;font-weight:650}
.dupla{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr));gap:16px;margin-bottom:16px}.larga{margin-bottom:16px}
svg{display:block;max-width:100%;height:auto;min-width:420px}.linha{stroke:var(--linha)}.chao{stroke:var(--suave);stroke-opacity:.6}.alvo{fill:transparent}.barra{fill:var(--barra)}.pico .barra,.ponto:hover .barra{fill:var(--pico)}text{fill:var(--suave);font:12px system-ui,sans-serif}.valor,.rotulo{fill:var(--tinta)}.valor{font-weight:600}
.dica-grafico{position:fixed;z-index:9;pointer-events:none;background:var(--tinta);color:var(--papel);padding:6px 10px;border-radius:4px;font-size:13px}
.busca{display:flex;gap:10px;align-items:center;margin-bottom:12px;flex-wrap:wrap}input,button{font:inherit;color:inherit;background:var(--papel);border:1px solid var(--linha);border-radius:4px;padding:8px 12px}input{flex:1;min-width:200px}button{cursor:pointer}button:disabled{opacity:.45;cursor:default}
table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--linha);white-space:nowrap}th button{border:0;padding:0;font-weight:650}.paginas{display:flex;gap:10px;align-items:center;margin-top:12px;color:var(--suave)}
@media print{body{background:#fff}section,.numeros{break-inside:avoid}.busca,.paginas{display:none}}`;

// Roda dentro do arquivo exportado; por isso não usa nada de fora dela.
function tabela(linhas) {
  const $ = (s) => document.querySelector(s), POR_PAGINA = 50;
  let ordem = -1, contrario = false, pagina = 0;
  const numero = new Intl.Collator("pt-BR", { numeric: true });
  function mostrar() {
    const termo = $("#busca").value.trim().toLowerCase(), vistas = linhas.filter((l) => l.slice(1, 5).join(" ").toLowerCase().includes(termo) || (termo.startsWith("sem") && l[0].toLowerCase().startsWith(termo)));
    if (ordem >= 0) vistas.sort((a, b) => numero.compare(a[ordem === 1 ? 5 : ordem], b[ordem === 1 ? 5 : ordem]) * (contrario ? -1 : 1));
    const total = Math.max(1, Math.ceil(vistas.length / POR_PAGINA));
    pagina = Math.min(pagina, total - 1);
    $("tbody").replaceChildren(...vistas.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA).map((l) => { const tr = document.createElement("tr"); for (const t of l.slice(0, 5)) tr.insertCell().textContent = t || "-"; return tr; }));
    $("#quantos").textContent = vistas.length + (vistas.length === 1 ? " registro" : " registros");
    $("#pagina").textContent = "Página " + (pagina + 1) + " de " + total;
    $("#antes").disabled = pagina === 0; $("#depois").disabled = pagina >= total - 1;
  }
  document.querySelectorAll("th button").forEach((b, i) => { b.onclick = () => { contrario = ordem === i && !contrario; ordem = i; document.querySelectorAll("th").forEach((th, k) => th.setAttribute("aria-sort", k === i ? (contrario ? "descending" : "ascending") : "none")); mostrar(); }; });
  $("#busca").oninput = () => { pagina = 0; mostrar(); };
  $("#antes").onclick = () => { pagina--; mostrar(); };
  $("#depois").onclick = () => { pagina++; mostrar(); };
  mostrar();
}

export function painelHtml(ciclos, { nome = "Easy SKU", agora = new Date() } = {}) {
  const d = dadosDoPainel(ciclos), quadro = (titulo, svg, classe = "") => `<section${classe && ` class="${classe}"`}><h2>${titulo}</h2>${svg}</section>`;
  const numeros = [["SKUs cadastrados", d.total], ["Semanas", ciclos.length], ["Média por semana", d.media.toLocaleString("pt-BR")], ["Melhor semana", `${d.melhor.valor} (${d.melhor.rotulo})`], ["Processos", d.procs.linhas.length]];
  const vazio = "<p>Nenhum SKU foi cadastrado nestas semanas.</p>";
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(nome)}: painel de cadastros</title><style>${CSS}</style></head><body><main>
<h1>Painel de cadastros</h1><p>Gerado pelo ${escapar(nome)} em ${dataHora(agora)}.</p>
<dl class="numeros">${numeros.map(([a, b]) => `<div><dt>${a}</dt><dd>${escapar(b)}</dd></div>`).join("")}</dl>
<div class="dupla">${quadro("SKUs por semana", colunas({ itens: d.semanas, unidade: "SKUs", titulo: "SKUs por semana", largura: 540 }))}${quadro("Processos diferentes por semana", colunas({ itens: d.processos, unidade: "processos", titulo: "Processos por semana", largura: 540 }))}</div>
${quadro("SKUs por dia", d.dias.length ? colunas({ itens: d.dias, unidade: "SKUs", titulo: "SKUs por dia", largura: 1120, altura: 280 }) : vazio, "larga")}
${quadro("SKUs por responsável", d.pessoas.length ? barras({ itens: d.pessoas, unidade: "SKUs", titulo: "SKUs por responsável", largura: 1120 }) : vazio, "larga")}
<section><h2>Todos os registros</h2><div class="busca"><input id="busca" type="search" placeholder="Buscar por SKU, responsável, processo ou data" aria-label="Buscar nos registros"><span id="quantos"></span></div>
<table><thead><tr>${["Semana", "Data", "SKU", "Responsável", "Processo"].map((t) => `<th><button type="button">${t}</button></th>`).join("")}</tr></thead><tbody></tbody></table>
<div class="paginas"><button id="antes" type="button">Anterior</button><span id="pagina"></span><button id="depois" type="button">Próxima</button></div></section></main>
<script>${ligarDicas};ligarDicas(document);(${tabela})(${JSON.stringify(d.linhas).replace(/</g, "\\u003c")})</script></body></html>`;
}
