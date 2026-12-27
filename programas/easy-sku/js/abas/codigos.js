// NCM e CEST.
import { plural } from "../ui/dom.js";
import { telaDeLote } from "./lote.js";
import { formatarCodigo, REGRAS } from "../nucleo/codigos.js";
import { EXEMPLO_NCM, EXEMPLO_CEST } from "../exemplos/listas.js";

export const montar = (tipo) => ({ nome, frase, uso, abas }) => {
  const { digitos, formato } = REGRAS[tipo], exemplo = tipo === "NCM" ? EXEMPLO_NCM : EXEMPLO_CEST;
  return telaDeLote({
    nome, frase, uso, abas, limite: 200, exemplo,
    planilha: () => ({ arquivo: `${tipo.toLowerCase()}_exemplo`, guia: tipo, titulos: ["ITEM", "CÓD. INTERNO", tipo], larguras: [7, 14, 24],
      linhas: exemplo.map((l, i) => { const r = formatarCodigo(l, tipo), erro = r.tipo === "erro"; return { celulas: [i + 1, 700101 + i, l], depois: r.texto, erro, notas: [erro ? `Não tem os ${digitos} dígitos. O programa marca e não muda a célula: é preciso conferir o código.` : "Os pontos foram para o lugar certo."] }; }) }),
    passos: ["Cole até 200 códigos, um por linha. Pontos, traços e espaços não atrapalham.", `O resultado sai no formato ${formato}. Código com mais ou menos de ${digitos} dígitos recebe um aviso no lugar.`,
      "A ferramenta confere a quantidade de dígitos. Ela não diz se o código existe nem se é o certo para o produto."],
    processar(linhas) {
      const r = linhas.map((l) => formatarCodigo(l, tipo)), erros = r.filter((x) => x.tipo === "erro").length, total = linhas.filter((l) => l.trim()).length;
      return { linhas: r.map((x) => ({ texto: x.texto, erro: x.tipo === "erro" })), texto: `${plural(total, "código conferido", "códigos conferidos")}. ${erros ? `${erros} com quantidade errada de dígitos.` : "Todos com a quantidade certa de dígitos."}` };
    },
  });
};
