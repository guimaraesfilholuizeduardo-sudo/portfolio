// Base das ferramentas de lote: cola as linhas à esquerda, processa e copia o resultado à direita.
import { el, botao, situacao } from "../ui/dom.js";
import { tela } from "../ui/ferramenta.js";
import { CaixaTexto, GrupoRolagem, copiarParaExcel } from "../ui/caixa_texto.js";
import { limpar_linhas } from "../nucleo/texto.js";
import { planilhaDoExemplo } from "../ui/planilha_exemplo.js";

/** processar(linhas) devolve { linhas: [{ texto, erro }], texto, tipo }. planilha(): os dados da planilha do exemplo, para ui/planilha_exemplo.js. */
export function telaDeLote({ nome, frase, uso, abas, passos, limite, exemplo, planilha = null, controles = [], processar, aoLimpar, aoMudar = null }) {
  const entrada = new CaixaTexto("Entrada", { limite, altura: 10, aoCtrlEnter: rodar, aoMudar: () => { aoMudar?.(entrada.obter()); largarExemplo(); } }), saida = new CaixaTexto("Resultado", { limite, altura: 10, contador: false, somenteLeitura: true });
  const grupo = new GrupoRolagem(), aviso = situacao();
  grupo.adicionar(entrada); grupo.adicionar(saida);
  entrada.texto.placeholder = "Cole aqui, uma linha por produto";
  entrada.texto.setAttribute("aria-label", "Entrada"); saida.texto.setAttribute("aria-label", "Resultado");

  const doExemplo = planilha && planilhaDoExemplo("Os mesmos produtos em uma planilha do Excel, inventados. Em amarelo, o que vai mudar. Clique em uma célula para ver o antes, o depois e o porquê.");

  function rodar() {
    const todas = limpar_linhas(entrada.obter()), linhas = todas.slice(0, limite);
    if (!linhas.some((l) => l.trim())) { saida.limpar(); saida.marcarLinhas([]); aviso.dizer("Cole pelo menos uma linha na entrada.", "alerta"); return; }
    const r = processar(linhas), erros = r.linhas.flatMap((l, i) => (l.erro ? [i + 1] : []));
    saida.definir(r.linhas.map((l) => l.texto));
    saida.marcarLinhas(erros);
    const onde = erros.length ? ` Confira ${erros.length === 1 ? "a linha" : "as linhas"} ${erros.slice(0, 8).join(", ")}${erros.length > 8 ? " e outras" : ""}.` : "";
    const sobra = todas.length > limite ? ` O limite é de ${limite} linhas por vez: da linha ${limite + 1} em diante nada foi processado.` : "";
    aviso.dizer(r.texto + onde + sobra, erros.length || sobra ? "alerta" : "ok");
  }
  /** O resultado do exemplo não fica ao lado do texto da pessoa. */
  let comExemplo = false;
  function largarExemplo() {
    if (!comExemplo || entrada.obter() === entrada.exemplo) return;
    comExemplo = false;
    saida.limpar(); saida.marcarLinhas([]); aviso.dizer(""); doExemplo?.esconder();
  }
  const verExemplo = async () => { entrada.definirExemplo(exemplo); rodar(); comExemplo = true; try { await doExemplo?.mostrar(planilha()); } catch (e) { console.error(e); doExemplo.esconder(); } };
  const raiz = tela({ nome, frase, uso, abas, passos, aoExemplo: verExemplo },
    el("div.linha.campos", {}, controles, botao("Processar", rodar, "primario"), botao("Copiar resultado", () => copiarParaExcel(saida)),
      botao("Limpar", () => { entrada.limpar(); saida.limpar(); saida.marcarLinhas([]); aoLimpar?.(); doExemplo?.esconder(); aviso.dizer(""); entrada.texto.focus(); }, "leve")),
    aviso.raiz, doExemplo?.faixa || null, el("div.lote", {}, entrada.raiz, saida.raiz), doExemplo?.raiz || null);
  return { raiz, exemplo: verExemplo, rodarDeNovo: () => { if (saida.obter()) rodar(); },
    trocarTexto(texto) { if (texto !== exemplo.join("\n")) doExemplo?.esconder(); entrada.definir(texto.split("\n")); if (texto.trim()) rodar(); else { saida.limpar(); saida.marcarLinhas([]); aviso.dizer(""); } } };
}
