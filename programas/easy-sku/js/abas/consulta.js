// Consulta rápida: busca nas listas de marcas e categorias enquanto a pessoa digita.
import { el, botao, situacao, comPausa, plural } from "../ui/dom.js";
import { tela, tabela } from "../ui/ferramenta.js";
import { mostrarAviso } from "../ui/dialogos.js";
import { buscarRegistros } from "../nucleo/consulta.js";
import { copiarTexto } from "../nucleo/excel.js";
import { lista, aoMudarConfig } from "../config.js";
import { montarCsv } from "../nucleo/csv.js";
import { baixar } from "../nucleo/zip.js";

function painel(qual, titulo) {
  const busca = el("input", { type: "search", placeholder: `Buscar ${titulo.toLowerCase()} por nome ou código`, "aria-label": `Buscar em ${titulo.toLowerCase()}`, autocomplete: "off" }), aviso = situacao();
  let achados = [];
  const t = tabela({
    colunas: [{ titulo: "Código", classe: "codigo", valor: (l) => l[0] || "" }, { titulo: "Nome", classe: "texto", valor: (l) => l.slice(1).filter(Boolean).join(" ") },
      { titulo: "Copiar", classe: "junto", valor: () => "", ver: (l) => el("span.linha", {}, botao("Código", () => copiar(l[0]), "pequeno"), botao("Nome", () => copiar(l[1] || l[0]), "pequeno")) }],
    vazio: "Nada encontrado com esse texto.",
  });
  async function copiar(texto) { await copiarTexto(texto); mostrarAviso(`Copiado: ${texto}`); }
  function buscar() {
    const usada = lista(qual), linhas = usada.linhas.slice(1), termo = busca.value;
    achados = termo.trim() ? buscarRegistros(linhas, termo) : linhas;
    t.definir(achados);
    aviso.dizer(`${termo.trim() ? `${achados.length.toLocaleString("pt-BR")} de ${plural(linhas.length, "registro", "registros")}` : plural(linhas.length, "registro", "registros")} ${usada.exemplo ? "na lista de exemplo. Carregue a sua em Configurações." : `em ${usada.nome}.`}`);
  }
  busca.addEventListener("input", comPausa(buscar, 80));
  aoMudarConfig(buscar);
  buscar();
  return { raiz: el("section.quadro.pilha", {}, el("h2", {}, titulo), busca, aviso.raiz, t.raiz, el("div.linha", {}, botao("Baixar em CSV", () => baixar(montarCsv(["CÓDIGO", "NOME"], achados.map((l) => [l[0] || "", l[1] || ""])), `${qual}.csv`)))), definir(v) { busca.value = v; buscar(); } };
}

export function montar({ nome, frase, uso }) {
  const marcas = painel("marcas", "Marcas"), categorias = painel("categorias", "Categorias");
  const exemplo = () => { marcas.definir("lu"); categorias.definir("tor"); };
  return { raiz: tela({ nome, frase, uso, aoExemplo: exemplo, passos: ["Digite parte do nome ou do código. Os nomes que começam com o texto aparecem primeiro.", "Use os botões da linha para copiar o código ou o nome."] }, el("div.dupla", {}, marcas.raiz, categorias.raiz)), exemplo, comecar: () => { if (lista("marcas").exemplo && lista("categorias").exemplo) exemplo(); } };
}
