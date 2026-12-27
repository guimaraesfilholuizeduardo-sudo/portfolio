// Demonstração: a descrição sendo corrigida letra por letra, dentro das casas que o cadastro aceita, e depois a planilha com 50.
// O texto de cada etapa sai da regra do programa (passos.js); aqui só acontece o movimento.
import { el } from "../../programas/easy-sku/js/ui/dom.js";
import { criarTocador, calmo } from "./tocador.js";
import { passosDe, casarLetras, eProibido, motores } from "./passos.js";
import { PRODUTOS, TIPOS } from "./exemplos_descricao.js";
import { CINQUENTA } from "../../programas/easy-sku/js/exemplos/cinquenta.js";

const COLUNAS = { largo: { longa: 35, curta: 40, ecommerce: 40 }, estreito: { longa: 14, curta: 10, ecommerce: 14 } };
const DIZERES = {
  chegou: ["Como chegou", (p) => (p.limite ? `O texto do fornecedor tem ${tam(p.passos[0].texto)} letras${tam(p.passos[0].texto) > p.limite ? `, e aqui só cabem ${p.limite}. O que passa está em vermelho` : `, e cabem ${p.limite}`}.` : "No e-commerce não há limite de letras. O que muda é o jeito de escrever.")],
  proibidos: ["Tira o que não pode", () => "Parênteses, traços, aspas e outros sinais não eram aceitos no cadastro."],
  maiusculas: ["Maiúsculas, sem acento", () => "O padrão era tudo em maiúsculas e sem acento."],
  iniciais: ["Iniciais maiúsculas", () => "Cada palavra começa com letra maiúscula."],
  medidas: ["Medidas em minúsculas", () => "60x60cm e 5m ficam em minúsculas."],
  marca: ["Marca no final", (p) => `O programa acha ${p.marca} pela lista de marcas e leva para o fim.`],
  limite: ["Cabe no limite", (p) => `A marca e as últimas palavras são encurtadas até caber em ${p.limite} letras. Se ainda passar, o fim sai. Número nunca é cortado no meio.`],
  lote: ["A planilha inteira", () => "Cada planilha trazia no mínimo 50 descrições, e a mesma regra passa por todas. Aqui ela vai devagar, para dar para ver."],
};
const tam = (t) => [...t].length;
const ALTURA = 34;   // altura de cada linha da planilha de 50

export function demoDescricao() {
  let produto = 0, tipo = "longa", plano, pecas = [], estreito = false, foi = -1;
  const casas = el("div.casas", { "aria-hidden": "true" }), letras = el("div.letras", { "aria-hidden": "true" }), quadro = el("div.quadro", {}, casas, letras);
  const conta = el("b"), contaDe = el("span"), agora = el("p.texto-atual");
  const placar = el("div.placar", {}, el("p.conta", {}, conta, contaDe), agora);
  const corpo = el("tbody"), feitas = el("b"), folha = el("div.folha50", { hidden: true }, el("div.janela", {}, el("table", {}, corpo)), el("p.conta", {}, feitas, el("span", {}, `de ${CINQUENTA.length} prontas`)));
  const escolher = (rotulo, itens, atual, aoTrocar) => { const g = el("div.escolha", { role: "group", "aria-label": rotulo }, itens.map(([id, nome]) => el("button", { type: "button", "aria-pressed": String(id === atual), onclick: (e) => { for (const b of g.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); aoTrocar(id); } }, nome))); return g; };
  const palco = el("div.palco.descricao", {}, el("div.opcoes", {}, escolher("Produto do exemplo", PRODUTOS.map(([n], i) => [i, n]), produto, (i) => { produto = i; preparar(); }), escolher("Tipo de descrição", TIPOS, tipo, (t) => { tipo = t; preparar(); })), quadro, placar, folha);

  const etapas = () => [...plano.passos.map(({ id }) => ({ nome: DIZERES[id][0], texto: DIZERES[id][1](plano), dura: id === "chegou" ? 3400 : 3800 })), { nome: DIZERES.lote[0], texto: DIZERES.lote[1](plano), dura: 7600 }];
  const lugar = (i) => { const c = COLUNAS[estreito ? "estreito" : "largo"][tipo]; return [i % c, Math.floor(i / c)]; };

  function medir() {
    estreito = palco.clientWidth < 720;
    const c = COLUNAS[estreito ? "estreito" : "largo"][tipo], maior = Math.max(...plano.passos.map((p) => tam(p.texto)), plano.limite || 0);
    quadro.style.setProperty("--colunas", c); quadro.style.setProperty("--linhas", Math.ceil(maior / c));
    casas.replaceChildren(...Array.from({ length: plano.limite || 0 }, () => el("i")));
  }
  const por = (p, i) => { const [x, y] = lugar(i); p.no.style.setProperty("--x", x); p.no.style.setProperty("--y", y); };
  const nova = (letra) => { const no = el("span", {}, letra === " " ? "" : letra); letras.append(no); return { no, letra }; };
  function vestir(p, i, id) {
    const passa = plano.limite && i >= plano.limite, pronto = id === plano.passos.at(-1).id;
    p.no.className = [p.letra === " " ? "vazia" : "", id === "chegou" && plano.limite && eProibido(p.letra) ? "ruim" : "", passa ? "passa" : pronto ? "pronta" : ""].join(" ");
  }
  function desenhar(k) { const { id, texto } = plano.passos[k]; letras.replaceChildren(); pecas = [...texto].map((l, i) => { const p = nova(l); por(p, i); vestir(p, i, id); return p; }); }

  function caminhar(k) {
    const { id, texto } = plano.passos[k], de = casarLetras(pecas.map((p) => p.letra).join(""), texto), usadas = new Set(de), antigas = pecas;
    let maior = -1;
    antigas.forEach((p, i) => { if (usadas.has(i)) return; p.no.classList.add("sai"); setTimeout(() => p.no.remove(), 900); });
    pecas = [...texto].map((l, i) => {
      const p = de[i] >= 0 ? antigas[de[i]] : nova(l), pulou = de[i] >= 0 && de[i] < maior || id === "marca" && i >= tam(texto) - tam(plano.marca || "");
      maior = Math.max(maior, de[i]);
      const mudou = p.letra !== l;
      p.letra = l; p.no.style.setProperty("--i", i);
      if (mudou) setTimeout(() => { p.no.textContent = l === " " ? "" : l; }, calmo ? 0 : 180 + i * 9);
      vestir(p, i, id);
      if (pulou) p.no.classList.add("leva");
      if (mudou) p.no.classList.add("vira");
      por(p, i);
      return p;
    });
  }

  function mostrarLote(sim) { folha.hidden = !sim; quadro.hidden = placar.hidden = sim; }
  function encherLote() {
    const lote = CINQUENTA.map((t) => [t, motores[tipo].linha(t).texto]);
    corpo.replaceChildren(...lote.map(([antes, depois], i) => el("tr", {}, el("th", { scope: "row" }, String(i + 7)), el("td", {}, el("span.antes", {}, antes), el("span.depois", {}, depois)), el("td.n", {}, el("span.antes", {}, String(tam(antes))), el("span.depois", {}, String(tam(depois)))))));
  }

  const t = criarTocador({
    nome: "correção de descrição", palco, etapas: (plano = passosDe(PRODUTOS[produto][1], tipo), etapas()),
    mostrar(i, { animar }) {
      const lote = i >= plano.passos.length;
      mostrarLote(lote);
      if (lote) { if (!corpo.children.length) encherLote(); foi = i; return; }
      if (!casas.children.length && plano.limite || foi < 0) medir();
      if (animar && i === foi + 1) caminhar(i); else desenhar(i);
      foi = i;
      const n = tam(plano.passos[i].texto), passou = plano.limite && n > plano.limite;
      conta.textContent = n; contaDe.textContent = plano.limite ? `de ${plano.limite} letras` : "letras";
      placar.classList.toggle("passou", !!passou); agora.textContent = plano.passos[i].texto;
    },
    quadro(f) {
      if (foi < plano.passos.length) return;
      const n = Math.min(CINQUENTA.length, Math.floor(f * 1.12 * CINQUENTA.length));
      [...corpo.children].forEach((tr, i) => tr.classList.toggle("feita", i < n));
      const cabe = Math.floor(folha.firstChild.clientHeight / ALTURA);
      corpo.parentNode.style.transform = `translateY(${-Math.max(0, Math.min(CINQUENTA.length - cabe, n - cabe * 0.6)) * ALTURA}px)`;
      feitas.textContent = n;
    },
  });
  function preparar() { plano = passosDe(PRODUTOS[produto][1], tipo); foi = -1; corpo.replaceChildren(); medir(); t.trocarEtapas(etapas()); }
  new ResizeObserver(() => { const antes = estreito; medir(); if (antes !== estreito && foi < plano.passos.length) desenhar(foi); }).observe(palco);
  return t.raiz;
}
