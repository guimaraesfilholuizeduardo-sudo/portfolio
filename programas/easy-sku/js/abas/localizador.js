// Process Localizator: procura planilhas pelo nome em uma pasta e nas subpastas.
import { el, botao, campo, situacao, plural, tamanhoDe } from "../ui/dom.js";
import { tela, tabela } from "../ui/ferramenta.js";
import { mostrarAviso } from "../ui/dialogos.js";
import { escolherPasta, Pasta } from "../nucleo/arquivos.js";
import { ler, gravar } from "../nucleo/guardado.js";
import { copiarTexto } from "../nucleo/excel.js";
import { montarCsv } from "../nucleo/csv.js";
import { baixar } from "../nucleo/zip.js";
import { dataHora, carimbo } from "../nucleo/datas.js";
import { criarXlsx, TIPO_XLSX } from "../nucleo/xlsx.js";
import { fichaDeExemplo } from "../exemplos/ficha.js";
import { CINQUENTA } from "../exemplos/cinquenta.js";

const DO_EXEMPLO = "48257";
const PLANILHA = /\.(xlsx|xlsm|xls|csv|ods)$/i;

/** Percorre a pasta aos poucos, para a busca poder ser parada. Pastas sem permissão são puladas e contadas. */
async function* percorrer(pasta, contagem) {
  if (!pasta.handle) { for (const f of pasta.arquivos) { const caminho = f.webkitRelativePath || f.name; yield { nome: f.name, pasta: caminho.slice(0, -f.name.length - 1), obter: async () => f }; } return; }
  const fila = [[pasta.handle, pasta.nome]];
  while (fila.length) {
    const [dir, caminho] = fila.shift();
    contagem.pastas++;
    try {
      for await (const [nome, h] of dir.entries()) {
        if (h.kind === "directory") fila.push([h, `${caminho}/${nome}`]);
        else yield { nome, pasta: caminho, obter: () => h.getFile() };
      }
    } catch { contagem.puladas++; }
  }
}

const CABECA = { negrito: true, fundo: "1F3F8F", cor: "FFFFFF" };
/** Planilha com os produtos inventados de uma marca. deExemplo(marca) devolve [SKU, descrição]. */
const deExemplo = (marca) => CINQUENTA.flatMap((t, i) => (t.toLowerCase().includes(marca) ? [[700200 + i, t]] : []));
const lista = (linhas, titulos = ["SKU", "Descrição do fornecedor"]) => criarXlsx([{ nome: "Produtos", congelar: "A2", larguras: [12, 90], linhas: [titulos.map((v) => ({ v, e: CABECA })), ...linhas] }]);
/** Uma pasta de processos inventada, com planilhas de verdade: dá para baixar e abrir no Excel. */
async function pastaDeExemplo() {
  const todos = CINQUENTA.map((t, i) => [700200 + i, t]);
  const conteudo = [
    ["48210_AQUALUME_ficha.xlsx", await fichaDeExemplo()], ["48210_AQUALUME_produtos.xlsx", await lista(deExemplo("aqualume"))], ["48233_TERRAVIVA.xlsx", await lista(deExemplo("terraviva"))],
    ["48257_lote1.xlsx", await lista(todos.slice(0, 25))], ["48257_lote2.xlsx", await lista(todos.slice(25))],
    ["48291_SERRALUX.csv", montarCsv(["SKU", "DESCRIÇÃO DO FORNECEDOR"], deExemplo("serralux"))], ["precos_novembro.xlsx", await lista(CINQUENTA.map((_, i) => [700200 + i, 19.9 + i * 7]), ["SKU", "Preço"])]];
  const arquivos = conteudo.map(([n, dados], i) => { const f = new File([dados], n, { type: n.endsWith(".csv") ? "text/csv" : TIPO_XLSX, lastModified: Date.now() - i * 86400000 * 3 }); Object.defineProperty(f, "webkitRelativePath", { value: `Processos de exemplo/${n.startsWith("48") ? n.slice(0, 5) : "Geral"}/${n}` }); return f; });
  return new Pasta({ arquivos, nome: "Processos de exemplo" });
}

export function montar({ nome, frase, uso }) {
  let pasta = null, buscando = null;
  const aviso = situacao(), termo = el("input", { type: "search", placeholder: "48210", autocomplete: "off" }), escolhida = el("p.suave", {}, "Nenhuma pasta escolhida.");
  const buscarBt = botao("Buscar", buscar, "primario"), pararBt = botao("Parar", () => { if (buscando) buscando.parar = true; });
  const caminho = (a) => `${a.pasta}/${a.nome}`;
  const tab = tabela({ vazio: "Escolha a pasta, digite o número do processo e clique em Buscar.", colunas: [{ titulo: "Arquivo", classe: "texto", valor: (a) => a.nome }, { titulo: "Pasta", classe: "texto", valor: (a) => a.pasta }, { titulo: "Modificado", classe: "junto", valor: (a) => a.quando, ver: (a) => dataHora(new Date(a.quando)) }, { titulo: "Tamanho", classe: "num", valor: (a) => a.tamanho, ver: (a) => tamanhoDe(a.tamanho) },
    { titulo: "Ações", classe: "junto", valor: () => "", ver: (a) => el("span.linha", {}, botao("Copiar caminho", async () => { await copiarTexto(caminho(a).replaceAll("/", "\\")); mostrarAviso("Caminho copiado, a partir da pasta escolhida."); }, "pequeno"), botao("Baixar cópia", async () => baixar(await a.obter(), a.nome), "pequeno")) }] });
  const csvBt = botao("Baixar lista em CSV", () => baixar(montarCsv(["ARQUIVO", "PASTA", "MODIFICADO", "TAMANHO (BYTES)"], tab.itens.map((a) => [a.nome, a.pasta, dataHora(new Date(a.quando)), a.tamanho])), `busca_${carimbo()}.csv`));
  pararBt.hidden = csvBt.hidden = true;

  async function buscar() {
    const texto = termo.value.trim().toLowerCase();
    if (!pasta) { aviso.dizer("Escolha primeiro a pasta onde procurar.", "alerta"); return; }
    if (!texto) { aviso.dizer("Digite o número do processo ou parte do nome.", "alerta"); termo.focus(); return; }
    if (pasta.handle && await pasta.handle.queryPermission({ mode: "read" }) !== "granted" && await pasta.handle.requestPermission({ mode: "read" }) !== "granted") { aviso.dizer("O navegador não recebeu permissão para ler a pasta.", "erro"); return; }
    if (buscando) buscando.parar = true;
    const esta = buscando = { parar: false }, contagem = { pastas: 0, puladas: 0 };
    let vistas = 0, achadas = 0, lote = [], ultima = performance.now();
    pararBt.hidden = false; csvBt.hidden = true; tab.definir([]);
    const mostrar = () => { if (lote.length) { tab.acrescentar(lote); lote = []; } aviso.dizer(`Procurando… ${vistas.toLocaleString("pt-BR")} planilhas vistas, ${achadas} encontradas.`); };
    try {
      for await (const a of percorrer(pasta, contagem)) {
        if (esta.parar) break;
        if (PLANILHA.test(a.nome) && !a.nome.startsWith("~$")) {
          vistas++;
          if (a.nome.toLowerCase().includes(texto)) { try { const f = await a.obter(); achadas++; lote.push({ ...a, quando: f.lastModified, tamanho: f.size }); } catch { contagem.puladas++; } }
        }
        if (performance.now() - ultima > 200) { mostrar(); await new Promise((ok) => setTimeout(ok)); ultima = performance.now(); }
      }
    } catch (e) { if (esta === buscando) aviso.dizer(`A busca parou: ${e.message}.`, "erro"); }
    if (esta !== buscando) return;
    mostrar(); buscando = null; pararBt.hidden = true; csvBt.hidden = !achadas;
    aviso.dizer(`${esta.parar ? "Busca parada. " : ""}${achadas ? plural(achadas, "planilha encontrada", "planilhas encontradas") : "Nenhuma planilha com esse nome"} em ${plural(vistas, "vista", "vistas")}.${contagem.puladas ? ` ${plural(contagem.puladas, "item não pôde ser lido", "itens não puderam ser lidos")}.` : ""}`, achadas ? "ok" : "alerta");
  }
  termo.addEventListener("keydown", (e) => { if (e.key === "Enter") buscar(); });
  function usar(p, exemplo) { pasta = p; escolhida.textContent = `Procurando em: ${p.nome}${exemplo ? ". Os arquivos são inventados." : ""}`; }
  const escolherBt = botao("Escolher pasta", async () => { const p = await escolherPasta({ id: "processos" }); if (!p) return; if (!pasta?.handle && termo.value === DO_EXEMPLO) termo.value = ""; usar(p); aviso.dizer(""); tab.definir([]); csvBt.hidden = true; if (p.handle) gravar("localizador.pasta", p.handle).catch(() => {}); termo.focus(); });
  ler("localizador.pasta").then((h) => { if (h?.entries && !pasta) usar(new Pasta({ handle: h, nome: h.name })); }).catch(() => {});
  const exemplo = async () => { usar(await pastaDeExemplo(), true); termo.value = DO_EXEMPLO; await buscar(); };
  const comecar = async () => { if (!await ler("localizador.pasta")) await exemplo(); };
  return { exemplo, comecar, raiz: tela({ nome, frase, uso, aoExemplo: exemplo, passos: ["Escolha a pasta dos processos. O navegador pede a sua permissão e lê só os nomes dos arquivos.", "Digite o número do processo e clique em Buscar. São procurados arquivos .xlsx, .xlsm, .xls, .csv e .ods.", "O site não consegue abrir o arquivo no Excel. Copie o caminho para achar no Explorador ou baixe uma cópia."] },
    el("div.linha", {}, escolherBt, escolhida), el("div.linha.campos", {}, el("div.cresce", {}, campo("Número do processo ou parte do nome", termo)), buscarBt, pararBt), aviso.raiz, tab.raiz, el("div.linha", {}, csvBt)) };
}
