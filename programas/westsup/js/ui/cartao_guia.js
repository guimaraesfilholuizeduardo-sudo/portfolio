// Faixa no alto de cada aba: o que ela resolveu, como funciona e o exemplo pronto. O texto vem de guia.js.
// Quando a ferramenta tem subabas, texto, passos e exemplo mudam junto com elas. As versões ficam uma em cima da outra e só
// uma aparece: assim o quadro tem sempre a altura da maior, e os botões das subabas não saem do lugar na troca.
import { el, botao } from "./dom.js";
import { GUIA } from "../guia.js";
import { mostrarAviso } from "./dialogos.js";
import { vigiarExemplo } from "../exemplos/na_ferramenta.js";

let contador = 0;
export function cartaoDoGuia(nome, tela) {
  const g = GUIA[nome], versoes = g.subs || [g];
  const idPassos = `passos-${g.id}-${++contador}`;
  const textos = versoes.map((v) => el("div", {}, el("h3", {}, v.frase), el("p", {}, v.resolve)));
  const listas = versoes.map((v) => el("ol.passos", {}, v.passos.map((p) => el("li", {}, p))));
  const passos = el("div.pilha.pilha-passos", { id: idPassos, hidden: true }, listas);
  const btExemplo = botao("", async () => {
    btExemplo.disabled = true;
    await comExemplo((janela) => janela.abrirExemplo(nome, g.subs?.[atual]));
    btExemplo.disabled = false;
  }, "exemplo-pronto");
  let atual = -1;
  function trocar(i) {
    if (i === atual || !versoes[i]) return;
    atual = i;
    for (const grupo of [textos, listas]) grupo.forEach((e, k) => e.classList.toggle("fora", k !== i));
    btExemplo.textContent = versoes[i].semPlanilha ? "Ver antes e depois" : "Ver planilha, antes e depois";
  }
  trocar(0);
  tela.addEventListener("subaba", (e) => { trocar(e.detail); encher(); });

  const btComo = botao("Como funciona", () => {
    passos.hidden = !passos.hidden;
    btComo.setAttribute("aria-expanded", String(!passos.hidden));
    btComo.textContent = passos.hidden ? "Como funciona" : "Esconder os passos";
  });
  btComo.setAttribute("aria-expanded", "false");
  btComo.setAttribute("aria-controls", idPassos);
  async function comExemplo(fazer) {
    try { await fazer(await import("../exemplos/janela.js")); }
    catch (e) { console.error(e); mostrarAviso("Não consegui abrir o exemplo. Confira a internet e tente de novo."); }
  }
  // a ferramenta abre com o exemplo pronto, e cada subaba também, na primeira vez em que aparece
  const vistas = new Set();
  async function encher() {
    if (vistas.has(atual)) return;
    vistas.add(atual);
    const sub = g.subs?.[atual], parte = (sub && tela.querySelectorAll(".conteudo-subaba")[atual]) || tela, soltar = vigiarExemplo(parte);
    await comExemplo((janela) => janela.mostrarNaFerramenta(nome, tela, sub, parte));
    soltar();
  }
  setTimeout(encher);   // a tela ainda vai entrar na página
  return el("section.guia-aba", { "aria-label": `O que faz: ${nome}` },
    el("img", { src: `midia/pecas/${g.peca}.webp`, alt: "", width: "92", height: "92" }),
    el("div.pilha", { "aria-live": "polite" }, textos),
    el("div.acoes", {}, btComo, btExemplo), passos);
}
