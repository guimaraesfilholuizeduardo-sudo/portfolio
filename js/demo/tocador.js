// O aparelho que passa cada demonstração: assistir, pausar, ir e voltar, repetir e mudar a velocidade.
// Quem visita só assiste. Cada demonstração desenha o próprio palco e avisa o que fazer em cada etapa.
//   criarTocador({ etapas: [{ nome, texto, dura }], palco, mostrar(i, { animar, v }), quadro?(fracao) }) -> { raiz, irPara, tocar, pausar, trocarEtapas }
//     mostrar: põe o palco no estado da etapa i ("v" é a velocidade: 1, 2 ou 4)      quadro: chamado durante a etapa, com o quanto dela já passou
import { el } from "../../programas/easy-sku/js/ui/dom.js";
import { icone } from "../../programas/easy-sku/js/ui/icones.js";

export const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const VELOCIDADES = [1, 2, 4];

export function criarTocador({ nome, etapas, palco, mostrar, quadro }) {
  let atual = 0, passou = 0, tocando = false, v = 1, visto = false, naTela = false, pedido = 0, ultimo = 0, barras = [];
  const trilha = el("ol.trilha"), titulo = el("h4"), texto = el("p"), rotulo = el("span"), desenho = el("span.sinal");
  const principal = el("button.btn.primario.tocar", { type: "button", onclick: () => (tocando ? pausar() : tocar()) }, desenho, rotulo);
  const volta = el("button.btn.redondo", { type: "button", "aria-label": "Etapa anterior", title: "Etapa anterior", onclick: () => { pausar(); irPara(atual - 1); } }, icone("anterior"));
  const segue = el("button.btn.redondo", { type: "button", "aria-label": "Próxima etapa", title: "Próxima etapa", onclick: () => { pausar(); irPara(atual + 1); } }, icone("proxima"));
  const ritmo = el("div.ritmo", { role: "group", "aria-label": "Velocidade" }, VELOCIDADES.map((n) => el("button", { type: "button", "aria-pressed": String(n === v), onclick: (e) => {
    v = n; raiz.style.setProperty("--v", 1 / n);
    for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", String(b === e.currentTarget));
  } }, `${n}x`)));
  const raiz = el("div.tocador", { role: "group", "aria-label": `Demonstração: ${nome}` }, palco,
    el("div.comando", {}, trilha, el("div.fala-da-etapa", {}, titulo, texto), el("div.botoes", {}, volta, principal, segue, ritmo)));

  function montarTrilha() {
    barras = etapas.map(() => el("i"));
    trilha.style.setProperty("--n", etapas.length);
    trilha.replaceChildren(...etapas.map((e, i) => el("li", {}, el("button", { type: "button", onclick: () => { pausar(); irPara(i); } }, el("span.barra", {}, barras[i]), el("span.nome", {}, `${i + 1}. ${e.nome}`)))));
  }
  function pintarTrilha() { barras.forEach((b, i) => { b.style.transform = `scaleX(${i < atual ? 1 : i > atual ? 0 : Math.min(1, passou / etapas[atual].dura)})`; }); }
  function pintarBotao() {
    const acabou = !tocando && atual === etapas.length - 1 && passou >= etapas[atual].dura;
    rotulo.textContent = tocando ? "Pausar" : acabou ? "Repetir" : "Assistir";
    desenho.replaceChildren(icone(tocando ? "pausa" : acabou ? "repetir" : "tocar"));
  }
  function irPara(i, { animar = true } = {}) {
    if (i < 0 || i >= etapas.length) return;
    atual = i; passou = tocando ? 0 : etapas[i].dura;
    [...trilha.children].forEach((li, k) => { li.className = k === i ? "agora" : k < i ? "foi" : ""; li.firstChild.toggleAttribute("aria-current", k === i); });
    titulo.textContent = etapas[i].nome; texto.textContent = etapas[i].texto;
    volta.disabled = i === 0; segue.disabled = i === etapas.length - 1;
    mostrar(i, { animar: animar && !calmo, v });
    if (!tocando) quadro?.(1);
    pintarTrilha(); pintarBotao();
  }
  function passo(t) {
    pedido = 0;
    if (!tocando || !naTela || document.hidden) { ultimo = 0; return; }
    if (ultimo) passou += Math.min(100, t - ultimo) * v;
    ultimo = t;
    quadro?.(Math.min(1, passou / etapas[atual].dura));
    if (passou >= etapas[atual].dura) {
      if (atual === etapas.length - 1) { pausar(); return; }
      irPara(atual + 1);
    }
    pintarTrilha();
    pedir();
  }
  const pedir = () => { if (!pedido && tocando) pedido = requestAnimationFrame(passo); };
  function tocar() {
    if (atual === etapas.length - 1 && passou >= etapas[atual].dura) { tocando = true; irPara(0); } else { tocando = true; if (passou >= etapas[atual].dura) irPara(atual + 1); }
    ultimo = 0; pintarBotao(); pedir();
  }
  function pausar() { tocando = false; pintarBotao(); }
  /** Troca o exemplo e começa de novo. */
  function trocarEtapas(novas) { etapas = novas; montarTrilha(); tocando = !calmo; irPara(0, { animar: false }); ultimo = 0; pintarBotao(); pedir(); }

  montarTrilha(); passou = 0; irPara(0, { animar: false }); passou = 0; quadro?.(0); pintarTrilha(); pintarBotao();
  // começa sozinho quando o palco aparece pela primeira vez, e espera quando o conjunto todo sai da tela
  new IntersectionObserver((vistos) => { if (vistos.at(-1).isIntersecting && !visto && !calmo) { visto = true; tocar(); } }, { threshold: 0.35 }).observe(palco);
  new IntersectionObserver((vistos) => { naTela = vistos.at(-1).isIntersecting; ultimo = 0; if (naTela) pedir(); }, { threshold: 0.25 }).observe(raiz);
  document.addEventListener("visibilitychange", () => { ultimo = 0; pedir(); });
  return { raiz, irPara, tocar, pausar, trocarEtapas, get atual() { return atual; } };
}
