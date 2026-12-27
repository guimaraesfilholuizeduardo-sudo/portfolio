// Conferir ficha (Planilha Analyzer no programa): confere a ficha de produto e devolve a planilha com as correções.
import { el, botao, campo, marcar, situacao, plural, tamanhoDe } from "../ui/dom.js";
import { tela, areaDeArquivo, tabela, janela, contadores } from "../ui/ferramenta.js";
import { perguntar, aviso as avisar } from "../ui/dialogos.js";
import { abrirLivro } from "../nucleo/livro.js";
import { lerFicha, Conferente, correcoes, conferirGravacao, linhasDoRelatorio, linhaNaGuia, TITULOS_DO_RELATORIO, CAMPOS } from "../nucleo/ficha.js";
import { numeroDaColuna } from "../nucleo/livro.js";
import { verPlanilha } from "../ui/planilha.js";
import { regras, lista } from "../config.js";
import { montarCsv } from "../nucleo/csv.js";
import { baixar } from "../nucleo/zip.js";
import { carimbo } from "../nucleo/datas.js";
import { fichaDeExemplo } from "../exemplos/ficha.js";
import { TIPO_XLSX } from "../nucleo/xlsx.js";

const FILTROS = { total: () => true, corrigidas: (r) => r.mudou, erros: (r) => r.erro, semCategoria: (r) => r.semCategoria, certas: (r) => !r.erro && !r.mudou };
const semProibidos = (t) => t.trim().replace(/[\\/:*?"<>|\s]+/g, "_");

export function montar({ nome, frase, uso }) {
  let arquivo = null, analise = null;
  const ligados = new Set(CAMPOS.map((c) => c.id)), aviso = situacao();
  const zona = areaDeArquivo({ titulo: "Escolher a ficha de produto", dica: "Clique ou solte aqui um arquivo .xlsx ou .xlsm. Ele não sai do seu computador.", tipos: [".xlsx", ".xlsm"], descricao: "Planilha do Excel", aoReceber: ([a]) => abrir(a), aoRecusar: (t) => aviso.dizer(t, "erro") });
  const processo = el("input", { type: "text", placeholder: "48210", autocomplete: "off" }), fornecedor = el("input", { type: "text", placeholder: "Nome do fornecedor", autocomplete: "off" });
  const numeros = contadores([{ id: "total", nome: "Linhas lidas" }, { id: "corrigidas", nome: "Com correção", classe: "ok" }, { id: "erros", nome: "Com erro", classe: "erro" }, { id: "semCategoria", nome: "Vieram sem categoria", classe: "alerta" }, { id: "certas", nome: "Sem problema" }], filtrar);
  const celula = ({ id }) => ({ classe: id === "ncm" || id === "cest" ? "codigo" : "texto", valor: (r) => r.depois[id], ver: (r) => { const t = r.depois[id], ruim = t.includes("!!"); return ruim ? el("span.ruim", {}, t) : t !== r.antes[id] ? el("span.mudou", { title: `Antes: ${r.antes[id] || "vazio"}` }, t) : t; } });
  const tab = tabela({ colunas: [{ titulo: "Linha", classe: "num", valor: (r) => r.linha }, { titulo: "SKU", classe: "codigo", valor: (r) => r.sku }, { titulo: "Marca", valor: (r) => r.marca }, ...CAMPOS.map((c) => ({ titulo: c.nome, ...celula(c) }))], vazio: "Nenhuma linha neste filtro.", aoEscolher: detalhar });
  // ---------------- planilha ou lista ----------------
  const visor = verPlanilha(), emLista = el("div.pilha", { hidden: true }, el("p.suave", {}, "O que está em verde foi corrigido. Clique em uma linha para ver o antes e o depois."), tab.raiz);
  const modos = [["Ver na planilha", false], ["Ver em lista", true]].map(([t, v]) => el("button", { type: "button", onclick: () => verEm(v) }, t));
  const escolhaDoModo = el("div.lados", { role: "group", "aria-label": "Como ver a ficha" }, modos);
  const antesBt = botao("Baixar a ficha como chegou", async () => { baixar(await arquivo.obter(), arquivo.nome); });
  async function verEm(lista) {
    emLista.hidden = !lista; visor.raiz.hidden = lista;
    modos.forEach((b, i) => b.setAttribute("aria-pressed", String(!!i === lista)));
    if (lista || !analise || analise.vista) return;
    analise.vista = true;
    const a = analise, mudancas = [];
    for (const r of a.linhas) for (const { id, guia } of CAMPOS) {
      const erro = r.depois[id].includes("!!"), g = a.ficha.guias[guia], linha = linhaNaGuia(a.modelo, guia, r.linha), coluna = numeroDaColuna(a.modelo.colunas[id]);
      if (g && (erro || a.trocas.get(g)?.has(`${linha},${coluna}`))) mudancas.push({ guia: g, linha, coluna, antes: r.antes[id], depois: r.depois[id], notas: r.notas[id] || [], erro });
    }
    const depois = a.trocas.size ? await abrirLivro((await a.livro.corrigir(a.trocas)).bytes) : a.livro;
    if (a === analise) await visor.mostrar({ antes: a.livro, depois, mudancas });
  }
  const baixarBt = botao("Baixar planilha corrigida", () => salvar(false), "primario"), gravarBt = botao("Gravar no arquivo original", () => salvar(true)), csvBt = botao("Baixar relatório em CSV", () => { baixar(montarCsv(TITULOS_DO_RELATORIO, linhasDoRelatorio(analise.linhas)), `relatorio_analise_${carimbo()}.csv`); });
  const resultado = el("div.pilha", { hidden: true }, numeros.raiz, escolhaDoModo, visor.raiz, emLista,
    el("section.quadro.pilha", {}, el("h2", {}, "Salvar"), el("div.linha.campos", {}, campo("Número do processo", processo), campo("Fornecedor", fornecedor), baixarBt, antesBt, gravarBt, csvBt), el("p.suave", {}, "O processo e o fornecedor viram o nome do arquivo baixado. O relatório em CSV traz o antes e o depois de todas as linhas. Macros, guias ocultas e formatação continuam como estavam.")));

  function filtrar(id) { if (!analise) return; tab.definir(analise.linhas.filter(FILTROS[id])); verEm(true); }

  async function abrir(novo) {
    arquivo = novo;
    await analisar();
  }

  async function analisar() {
    if (!arquivo) return;
    aviso.dizer("Lendo a planilha…"); resultado.hidden = true; analise = null;
    try {
      const f = await arquivo.obter(), modificado = f.lastModified, livro = await abrirLivro(new Uint8Array(await f.arrayBuffer())), r = regras(), ficha = await lerFicha(livro, r.modelo);
      zona.mudar(arquivo.nome, `${tamanhoDe(f.size)}. Clique ou solte outro arquivo para trocar.`);
      if (!ficha.guias.basicos && !ficha.guias.ecommerce) throw new Error(`não achei as guias "${r.modelo.basicos}" e "${r.modelo.ecommerce}". Este arquivo tem: ${livro.guias.filter((g) => !g.oculta).map((g) => g.nome).join(", ")}. Você pode trocar os nomes em Configurações`);
      const conferente = new Conferente(r), linhas = [];
      for (let n = r.modelo.de; n <= r.modelo.ate; n++) { const l = conferente.linha(ficha, n, ligados); if (l) linhas.push(l); }
      const marcadas = new Set(ligados);
      analise = { livro, ficha, linhas, modelo: r.modelo, marcadas, modificado, trocas: correcoes(linhas, marcadas, ficha, r.modelo) };
      const contagem = Object.fromEntries(Object.entries(FILTROS).map(([k, f2]) => [k, linhas.filter(f2).length]));
      numeros.definir(contagem); numeros.marcar("total"); tab.definir(linhas);
      const cortadas = linhas.reduce((n, l) => n + l.cortadas.length, 0), quantas = [...analise.trocas.values()].reduce((n, m) => n + m.size, 0), faltou = ["basicos", "ecommerce"].filter((g) => !ficha.guias[g]).map((g) => `"${r.modelo[g]}"`);
      resultado.hidden = !linhas.length;
      baixarBt.disabled = !quantas; gravarBt.disabled = !quantas; gravarBt.hidden = !arquivo.handle; antesBt.hidden = !arquivo.exemplo;
      if (linhas.length) await verEm(false);
      if (!linhas.length) aviso.dizer(`Nenhum produto entre as linhas ${r.modelo.de} e ${r.modelo.ate}. Confira as posições da ficha em Configurações.`, "alerta");
      else aviso.dizer(`${plural(linhas.length, "produto lido", "produtos lidos")} e ${plural(quantas, "célula para corrigir", "células para corrigir")}.${cortadas ? ` ${plural(cortadas, "descrição perdeu", "descrições perderam")} palavras do final para caber: confira.` : ""}${faltou.length ? ` A guia ${faltou.join(" e ")} não existe neste arquivo.` : ""}${lista("marcas").exemplo || lista("categorias").exemplo ? " Marcas e categorias vêm das listas de exemplo: carregue as suas em Configurações." : ""}`, contagem.erros || faltou.length || cortadas ? "alerta" : "ok");
    } catch (e) { aviso.dizer(`Não deu para ler o arquivo: ${e.message}.`, "erro"); }
  }

  function detalhar(r) {
    const linhas = CAMPOS.flatMap(({ id, nome: titulo }) => [el("strong", {}, titulo), el("span", {}, r.antes[id] || "vazio"), el("span", {}, r.depois[id].includes("!!") ? el("span.ruim", {}, r.depois[id]) : r.depois[id] !== r.antes[id] ? el("span.mudou", {}, r.depois[id]) : "sem mudança")]);
    const motivos = CAMPOS.filter((c) => r.notas[c.id]).map((c) => el("li", {}, el("strong", {}, `${c.nome}: `), r.notas[c.id].join(" ")));
    janela(`Linha ${r.linha}${r.sku ? `, SKU ${r.sku}` : ""}`, el("div.antes-depois", {}, ["Campo", "Na planilha", "Depois da correção"].map((t) => el("span.cab.coluna", {}, t)), linhas), motivos.length ? el("ul.motivos", {}, motivos) : null);
  }

  async function salvar(noOriginal) {
    if (!analise) return;
    try {
      const { bytes, gravadas, comFormula } = await analise.livro.corrigir(analise.trocas), ext = arquivo.nome.slice(arquivo.nome.lastIndexOf(".")), blob = new Blob([bytes], { type: ext.toLowerCase() === ".xlsm" ? "application/vnd.ms-excel.sheet.macroEnabled.12" : TIPO_XLSX });
      const ruins = await conferirGravacao(bytes, analise.trocas);
      if (ruins.length) throw new Error(`${plural(ruins.length, "célula não passou", "células não passaram")} na conferência e nada foi gravado. Confira na planilha: ${ruins.slice(0, 5).join(", ")}${ruins.length > 5 ? " e outras" : ""}`);
      const formulas = comFormula ? ` ${plural(comFormula, "delas tem", "delas têm")} fórmula: confira ao abrir, porque o Excel pode recalcular.` : "";
      if (!noOriginal) {
        const partes = [processo.value, fornecedor.value].map(semProibidos).filter(Boolean), final = (partes.length ? partes.join("_").toUpperCase() : `${arquivo.nome.slice(0, -ext.length)}_CORRIGIDA`) + ext.toLowerCase();
        if (!await baixar(blob, final)) { aviso.dizer(`${final} não foi baixado. Clique em Baixar planilha corrigida para tentar de novo.`, "alerta"); return; }
        aviso.dizer(`${plural(gravadas, "célula corrigida", "células corrigidas")} em ${final}.${formulas}`, "ok");
        return;
      }
      if (!await perguntar(`${plural(gravadas, "célula será trocada", "células serão trocadas")} em ${arquivo.nome}.\n\nAntes de gravar, uma cópia do arquivo como ele está agora vai para a sua pasta de downloads. Feche o arquivo no Excel antes de continuar.`, "Gravar no arquivo original?")) return;
      const permissao = await arquivo.handle.requestPermission({ mode: "readwrite" });
      if (permissao !== "granted") { aviso.dizer("O navegador não recebeu permissão para gravar neste arquivo. Use Baixar planilha corrigida.", "erro"); return; }
      const agora = await arquivo.obter();
      if (agora.lastModified !== analise.modificado) { await avisar("O arquivo mudou depois da análise. Vou ler de novo; confira o resultado e grave outra vez."); await analisar(); return; }
      if (!await baixar(new Blob([await agora.arrayBuffer()]), `${arquivo.nome.slice(0, -ext.length)}_backup_${carimbo()}${ext}`)) { aviso.dizer("A cópia de segurança não foi baixada, então nada foi gravado no arquivo original.", "alerta"); return; }
      const w = await arquivo.handle.createWritable();
      await w.write(blob); await w.close();
      const relido = new Uint8Array(await (await arquivo.obter()).arrayBuffer());
      if (relido.length !== bytes.length || relido.some((b, i) => b !== bytes[i])) { aviso.dizer(`${arquivo.nome} não ficou igual ao que foi gravado. Use a cópia de segurança que está nos downloads.`, "erro"); return; }
      await analisar();
      aviso.dizer(`${plural(gravadas, "célula corrigida", "células corrigidas")} em ${arquivo.nome}, com a gravação conferida. A cópia de segurança está nos downloads.${formulas}`, "ok");
    } catch (e) { aviso.dizer(`Não deu para salvar: ${e.message}.`, "erro"); }
  }

  const exemplo = async () => { const f = new File([await fichaDeExemplo()], "ficha_de_exemplo.xlsx"); await abrir({ nome: f.name, handle: null, exemplo: true, obter: async () => f }); };
  const opcoes = el("fieldset.linha.semborda", {}, el("legend", {}, "O que corrigir"), CAMPOS.map((c) => marcar(c.nome, true, (sim) => { if (sim) ligados.add(c.id); else ligados.delete(c.id); if (analise) analisar(); })));
  return { exemplo, raiz: tela({ nome, frase, uso, aoExemplo: exemplo, passos: ["Escolha a ficha preenchida pelo fornecedor. A conferência começa na hora.", "Veja a ficha como chegou e como ficou, com o motivo de cada correção. As correções seguem as mesmas regras das ferramentas de descrição, NCM e CEST.", "Baixe a planilha corrigida. No Chrome e no Edge também dá para gravar no próprio arquivo.",
    "As guias, linhas e colunas da sua ficha são definidas em Configurações."] }, zona.raiz, opcoes, aviso.raiz, resultado) };
}
