// Janela do programa: menu, tela inicial e troca de ferramentas pelo endereço (programa.html#ncm).
import { el, botao } from "./ui/dom.js";
import { icone } from "./ui/icones.js";
import { FERRAMENTAS, MENU, itemDe } from "./registro.js";
import { carregarConfig } from "./config.js";
import { carregarHistorico } from "./historico.js";
import { ler, gravar } from "./nucleo/guardado.js";
import { ligarDicas } from "./ui/grafico.js";
import { montarInicio } from "./inicio.js";
import { ligarMoldura } from "./nucleo/moldura.js";

const area = document.querySelector("#area"), nav = document.querySelector(".menu nav"), veu = document.querySelector(".veu"), abreMenu = document.querySelector("#abre-menu");
const paineis = new Map();   // id -> { painel, ferramenta }: cada ferramenta continua aberta ao trocar de tela

const ultima = new Map();    // item do menu -> a guia aberta por último nele

function item(nome, desenho, abrirItem, menu = null) {
  const b = el("button.item", { type: "button", onclick: () => { abrirItem(); menuAberto(false); } }, icone(desenho), el("span", {}, nome));
  b.menu = menu;
  return b;
}
const daFerramenta = (m) => item(m.nome, m.icone, () => { location.hash = ultima.get(m) || m.telas[0].id; }, m);
nav.append(item("Painel", "grafico", () => { location.hash = ""; }));
for (const grupo of new Set(MENU.map((m) => m.grupo).filter(Boolean))) nav.append(el("div.grupo", { role: "group", "aria-label": grupo }, MENU.filter((m) => m.grupo === grupo).map(daFerramenta)));
const rodape = document.querySelector(".menu footer");
rodape.prepend(...MENU.filter((m) => !m.grupo).map(daFerramenta));

/** Guias das telas que dividem o mesmo item do menu. */
const guias = (f) => { const { telas } = itemDe(f.id); return telas.length > 1 ? telas.map((t) => ({ id: t.id, nome: t.aba, atual: t === f })) : null; };

async function abrir(id) {
  const painel = el("div.painel", {}, el("p.carregando", {}, "Abrindo…")), ferramenta = FERRAMENTAS.find((f) => f.id === id);
  const registro = { painel, tela: null };
  paineis.set(id, registro);
  area.append(painel);
  try {
    registro.tela = ferramenta ? (await ferramenta.carregar()).montar({ nome: ferramenta.menu || ferramenta.nome, frase: ferramenta.frase, uso: ferramenta.uso, abas: guias(ferramenta) }) : montarInicio();
    painel.replaceChildren(registro.tela.raiz);
  } catch (e) {
    console.error(e);
    paineis.delete(id);
    painel.replaceChildren(el("p.carregando", {}, "Não foi possível abrir esta ferramenta. Confira a internet e tente de novo."), botao("Tentar de novo", () => { painel.remove(); mostrar(); }));
  }
  return registro;
}

async function mostrar() {
  const [pedido, extra] = location.hash.slice(1).split("/"), ferramenta = FERRAMENTAS.find((f) => f.id === pedido), id = ferramenta?.id || "";
  for (const p of paineis.values()) p.painel.classList.remove("ativo");
  const nova = !paineis.has(id), aberta = paineis.get(id) || abrir(id);
  paineis.get(id).painel.classList.add("ativo");
  area.scrollTop = 0;
  const menu = id ? itemDe(id) : null;
  if (menu) ultima.set(menu, id);
  for (const b of document.querySelectorAll(".menu .item")) b.menu === menu ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
  document.title = ferramenta ? `${ferramenta.nome} - Easy SKU` : "Easy SKU";
  if (id) ler("recentes", []).then((r) => gravar("recentes", [id, ...r.filter((x) => x !== id)].slice(0, 5))).catch(() => {});
  const { tela } = await aberta;
  tela?.aoMostrar?.();
  if (extra === "exemplo") { history.replaceState(null, "", `#${id}`); tela?.exemplo?.(); }   // a página do portfólio pediu o exemplo
  else if (nova) (tela?.comecar || tela?.exemplo)?.();   // a ferramenta já abre com o exemplo pronto; comecar() deixa quieto quem tem dados próprios
}

function menuAberto(sim) {
  document.body.classList.toggle("com-menu", sim);
  veu.hidden = !sim;
  abreMenu.setAttribute("aria-expanded", sim);
}
abreMenu.addEventListener("click", () => menuAberto(!document.body.classList.contains("com-menu")));
veu.addEventListener("click", () => menuAberto(false));
addEventListener("keydown", (e) => { if (e.key === "Escape") menuAberto(false); });
for (const ev of ["dragover", "drop"]) addEventListener(ev, (e) => e.preventDefault());   // arquivo solto fora da área não abre no navegador

const btTema = document.querySelector("#tema"), btTela = document.querySelector("#tela-cheia"), raiz = document.documentElement;
btTela.prepend(icone("tela")); abreMenu.prepend(icone("menu"));
const rotularTema = () => {
  const escuro = raiz.dataset.tema === "escuro";
  btTema.replaceChildren(icone(escuro ? "sol" : "lua"), escuro ? "Tema claro" : "Tema escuro");
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(raiz).getPropertyValue("--fundo").trim();
};
btTema.addEventListener("click", () => {
  raiz.dataset.tema = raiz.dataset.tema === "escuro" ? "claro" : "escuro";
  try { localStorage.setItem("easysku.visual", raiz.dataset.tema); } catch { /* vale só até fechar */ }
  rotularTema();
});
rotularTema();
btTela.hidden = !document.fullscreenEnabled;
btTela.addEventListener("click", () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()));

ligarDicas(document);
await Promise.all([carregarConfig(), carregarHistorico()]);
addEventListener("hashchange", mostrar);
await mostrar();
ligarMoldura((id) => location.replace(`#${id}/exemplo`));
