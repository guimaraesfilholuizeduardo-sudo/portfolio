// Descrição longa, curta e e-commerce: a mesma tela, com regras diferentes.
import { el, campo, plural } from "../ui/dom.js";
import { telaDeLote } from "./lote.js";
import { MotorDescricao, LISTA_PROIBIDOS } from "../nucleo/descricoes.js";
import { regras, lista, aoMudarConfig } from "../config.js";
import { notasDaDescricao } from "../nucleo/ficha.js";
import { CINQUENTA } from "../exemplos/cinquenta.js";

const LINHAS = 50;
const comum = { texto: null, marca: "" };   // as três guias trabalham sobre o mesmo texto e a mesma marca; null é antes do primeiro texto

export const montar = (tipo) => ({ nome, frase, uso, abas }) => {
  const maiusculas = tipo !== "ecommerce", limite = () => (maiusculas ? regras().limites[tipo] : 9999);
  let motor, minha = null;
  const marca = el("input", { type: "text", placeholder: "Achar sozinho", autocomplete: "off", oninput: () => { comum.marca = marca.value; } }), avisoDaLista = el("p.suave");
  function atualizar() {
    const { acentos, pontoNoNumero, marcas, marcaMaiuscula, medidaMinuscula } = regras(), usada = lista("marcas");
    motor = new MotorDescricao({ limite: limite(), modo: maiusculas ? "maiusculas" : "titulo", abrevia: maiusculas, marcas, acentos, pontoNoNumero, marcaMaiuscula, medidaMinuscula });
    avisoDaLista.textContent = usada.exemplo ? "Usando a lista de marcas de exemplo. Carregue a sua em Configurações." : `${plural(motor.marcas.length, "marca", "marcas")} em ${usada.nome}.`;
  }
  atualizar();
  const t = telaDeLote({
    nome, uso, abas, frase: maiusculas ? frase.replace(/até \d+|em \d+/, (x) => x.replace(/\d+/, limite())) : frase, limite: LINHAS, exemplo: CINQUENTA,
    planilha: () => ({ arquivo: `descricoes_${tipo}_exemplo`, guia: "Descrições", titulos: ["ITEM", "CÓD. INTERNO", "DESCRIÇÃO"], larguras: [7, 14, 96],
      linhas: motor.lote(CINQUENTA, marca.value).linhas.map((l, i) => ({ celulas: [i + 1, 700101 + i, CINQUENTA[i]], depois: l.texto, notas: notasDaDescricao(tipo, CINQUENTA[i], { texto: l.texto, cortou: l.cortou, marca: l.marca }, motor) })) }),
    passos: [`Cole até ${LINHAS} descrições, uma por linha. Dá para copiar direto de uma coluna do Excel.`,
      "A marca é achada pela lista de marcas. Se ela não estiver no texto, escreva no campo Marca e ela vale para todas as linhas.",
      maiusculas ? `Estes caracteres viram espaço: ${LISTA_PROIBIDOS.join(" ")}. Nas linhas que passarem do limite, a marca e as últimas palavras são encurtadas. Se ainda não couber, o fim sai e a linha é avisada. Número nunca é cortado no meio.` : "Aqui nada é abreviado nem cortado.",
      "Clique em Processar (ou Ctrl + Enter) e depois em Copiar resultado."],
    controles: [campo("Marca", marca)],
    aoLimpar: () => { marca.value = comum.marca = ""; },
    aoMudar: (texto) => { minha = comum.texto = texto; },
    processar(linhas) {
      const r = motor.lote(linhas, marca.value), feitas = r.linhas.filter((_, i) => linhas[i].trim()), acima = feitas.filter((l) => l.passou).length, limpas = feitas.filter((l) => l.limpou).length, cortadas = feitas.filter((l) => l.cortou).length;
      const partes = [`${plural(feitas.length, "descrição pronta", "descrições prontas")}.`];
      if (maiusculas) partes.push(acima ? `${acima} ${acima === 1 ? "passou" : "passaram"} de ${motor.limite} letras.` : `Todas com até ${motor.limite} letras.`);
      if (cortadas) partes.push(`${cortadas} ${cortadas === 1 ? "perdeu" : "perderam"} palavras do final para caber.`);
      if (limpas && maiusculas) partes.push(`${limpas} ${limpas === 1 ? "tinha" : "tinham"} caracteres proibidos.`);
      if (r.marca) partes.push(`Marca do lote: ${r.marca}.`);
      return { linhas: r.linhas.map((l) => ({ texto: l.texto, erro: maiusculas && (l.passou || l.cortou) })), texto: partes.join(" ") };
    },
  });
  t.raiz.children[1].append(avisoDaLista);
  aoMudarConfig(() => { atualizar(); t.rodarDeNovo(); });
  t.aoMostrar = () => { if (minha === comum.texto && marca.value === comum.marca) return; marca.value = comum.marca; t.trocarTexto(comum.texto); };
  t.comecar = () => { if (comum.texto === null || comum.texto === CINQUENTA.join("\n")) return t.exemplo(); };   // o que a pessoa escreveu em outra guia fica
  return t;
};
