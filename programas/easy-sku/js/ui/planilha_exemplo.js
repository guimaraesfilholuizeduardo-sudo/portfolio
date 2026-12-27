// A planilha de Excel do exemplo: uma faixa no alto da ferramenta, para ver e baixar. A planilha só abre, mais embaixo, quando a pessoa clica.
//   const p = planilhaDoExemplo("O texto da planilha"); p.faixa e p.raiz entram na tela
//   await p.mostrar({ arquivo, guia, titulos, larguras, linhas })   linhas: [{ celulas, depois, notas, erro }]
//   A coluna corrigida é a última. Linha com erro fica como chegou, só marcada para conferir.
import { el, botao } from "./dom.js";
import { icone } from "./icones.js";
import { verPlanilha } from "./planilha.js";
import { criarXlsx, TIPO_XLSX } from "../nucleo/xlsx.js";
import { abrirLivro } from "../nucleo/livro.js";
import { baixar } from "../nucleo/zip.js";

const CABECA = { negrito: true, fundo: "1F3F8F", cor: "FFFFFF" };

/** A faixa com os botões e o quadro com a planilha. */
export function quadroDePlanilha(texto) {
  let dados = null, desenhada = false;
  const visor = verPlanilha(), botoes = el("div.linha"), verBt = botao("Ver a planilha", () => abrir(raiz.hidden), "primario");
  const raiz = el("section.quadro.pilha.planilha-exemplo", { hidden: true }, el("div.titulo", {}, el("h2", {}, "Planilha de exemplo"), botao("Esconder", () => { abrir(false); verBt.focus(); }, "leve")), el("p.suave", {}, texto), visor.raiz);
  const faixa = el("div.faixa-planilha", { hidden: true }, icone("planilha"), el("span", {}, "O exemplo em Excel"), botoes);
  function abrir(sim) {
    raiz.hidden = !sim; verBt.textContent = sim ? "Esconder a planilha" : "Ver a planilha"; verBt.setAttribute("aria-expanded", sim);
    if (!sim) return;
    if (!desenhada) { desenhada = true; visor.mostrar(dados); }   // só agora: a planilha mede a própria largura para desenhar
    raiz.scrollIntoView({ block: "start" });
  }
  return { raiz, faixa, esconder() { abrir(false); faixa.hidden = true; },
    /** baixaveis: [{ rotulo, nome, bytes }] */
    mostrar({ antes, depois, mudancas = [], vazio, baixaveis }) {
      dados = { antes, depois: depois || antes, mudancas, vazio }; desenhada = false; abrir(false);
      botoes.replaceChildren(verBt, ...baixaveis.map((a) => botao(a.rotulo, () => baixar(new Blob([a.bytes], { type: TIPO_XLSX }), a.nome))));
      faixa.hidden = false;
    } };
}

export function planilhaDoExemplo(texto) {
  const quadro = quadroDePlanilha(texto);
  return { raiz: quadro.raiz, faixa: quadro.faixa, esconder: quadro.esconder,
    async mostrar({ arquivo, guia, titulos, larguras, linhas }) {
      const coluna = titulos.length, montar = (pronta) => criarXlsx([{ nome: guia, larguras, congelar: "A2", linhas: [titulos.map((v) => ({ v, e: CABECA })), ...linhas.map((l) => (pronta && !l.erro ? [...l.celulas.slice(0, -1), l.depois] : l.celulas))] }]);
      const [chegou, pronta] = await Promise.all([montar(false), montar(true)]), antes = await abrirLivro(chegou), folha = antes.guias[0];
      const mudancas = linhas.flatMap((l, i) => (l.erro || l.depois !== l.celulas.at(-1) ? [{ guia: folha, linha: i + 2, coluna, antes: l.celulas.at(-1), depois: l.depois, notas: l.notas, erro: l.erro }] : []));
      quadro.mostrar({ antes, depois: await abrirLivro(pronta), mudancas, baixaveis: [{ rotulo: "Baixar como chegou", nome: `${arquivo}.xlsx`, bytes: chegou }, { rotulo: "Baixar planilha corrigida", nome: `${arquivo}_CORRIGIDA.xlsx`, bytes: pronta }] });
    } };
}
