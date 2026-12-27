// Cods Livres: conta os SKUs pintados de amarelo na planilha e acompanha a semana de cadastros.
import { el, botao, campo, escolha, situacao, comPausa, plural } from "../ui/dom.js";
import { tela, areaDeArquivo, tabela, janela, deHandle } from "../ui/ferramenta.js";
import { perguntar, perguntarSimNaoCancelar, mostrarAviso } from "../ui/dialogos.js";
import { colunas } from "../ui/grafico.js";
import { contaDaPrevisao } from "../ui/painel.js";
import { resumir } from "../nucleo/resumo.js";
import { abrirLivro } from "../nucleo/livro.js";
import { lerCodigosLivres, buscarSku } from "../nucleo/livres.js";
import { contarProcessos, nomeDaSemana } from "../nucleo/ciclos.js";
import { iso, ddmm, somarDias, hora, carimbo } from "../nucleo/datas.js";
import { ler, gravar, protegerDados } from "../nucleo/guardado.js";
import { escolherPasta, pedirEscrita, podeGravarEmPasta, Pasta } from "../nucleo/arquivos.js";
import { copiarTexto, preparar_para_excel } from "../nucleo/excel.js";
import { montarCsv } from "../nucleo/csv.js";
import { baixar } from "../nucleo/zip.js";
import { relatorioExcel } from "../nucleo/relatorio_excel.js";
import { painelHtml } from "../nucleo/painel_html.js";
import { TIPO_XLSX } from "../nucleo/xlsx.js";
import { livresDeExemplo } from "../exemplos/planilhas.js";
import { quadroDePlanilha } from "../ui/planilha_exemplo.js";
import * as historico from "../historico.js";

const INTERVALOS = [["0", "Desligada"], ["2", "A cada 2 minutos"], ["5", "A cada 5 minutos"], ["10", "A cada 10 minutos"], ["30", "A cada 30 minutos"]];
const PROCURA = 300, COPIA = "easy_sku_historico.json";

export function montar({ nome, frase, uso }) {
  let arquivo = null, dados = null, achados = [], relogio = 0, lendo = false, novos = new Set();
  const aviso = situacao(), faixaExemplo = el("div.faixa-aviso", { hidden: true }, el("span", {}, "Você está vendo dados de exemplo. Nada disto é gravado."), botao("Sair do exemplo", sairDoExemplo, "pequeno"));
  const zona = areaDeArquivo({ titulo: "Escolher a planilha de códigos livres", dica: "Coluna A com o SKU, B com o processo e C com o responsável. SKU cadastrado é a célula pintada de amarelo.", tipos: [".xlsx", ".xlsm"], descricao: "Planilha do Excel", aoReceber: ([a]) => trocar(a), aoRecusar: (t) => aviso.dizer(t, "erro") });
  const lerBt = botao("Ler de novo (F5)", () => atualizar(true), "primario"), intervalo = escolha(INTERVALOS, "0", (v) => { gravar("livres.intervalo", v); programar(v); });
  lerBt.disabled = true;

  const n = Object.fromEntries(["hoje", "semana", "mes", "previsao", "cadastrados", "livres"].map((k) => [k, el("b", {}, "0")]));
  const cartoes = el("div.contadores", {}, [["hoje", "Hoje"], ["semana", "Nesta semana"], ["mes", "Neste mês"], ["previsao", "Previsão da semana"], ["cadastrados", "Já cadastrados"], ["livres", "Códigos livres"]].map(([k, t]) => el("div" + (k === "hoje" ? ".ok" : ""), {}, n[k], el("span", {}, t))));
  // ---------------- cópia do histórico em uma pasta ----------------
  let pastaDaCopia = null;
  const copiaTexto = el("p.suave"), copiaBt = botao("Escolher a pasta da cópia", escolherCopia), pararCopiaBt = botao("Parar de copiar", async () => { pastaDaCopia = null; await gravar("livres.copia", null); contarCopia(); }, "leve");
  function contarCopia(texto) {
    copiaBt.textContent = pastaDaCopia ? "Trocar a pasta da cópia" : "Escolher a pasta da cópia"; pararCopiaBt.hidden = !pastaDaCopia;
    copiaTexto.textContent = texto || (pastaDaCopia ? `A cada leitura o histórico é copiado para ${COPIA}, na pasta ${pastaDaCopia.nome}.` : "O histórico fica só neste navegador. Escolha uma pasta e ele é copiado para ela a cada leitura. Para trazer a cópia de volta, use Importar backup em Configurações.");
  }
  /** pedido: a pessoa clicou agora, então o navegador pode pedir permissão. */
  async function copiarHistorico(pedido) {
    if (!pastaDaCopia || historico.exemplo) return;
    try {
      if (await pastaDaCopia.handle.queryPermission({ mode: "readwrite" }) !== "granted" && !(pedido && await pedirEscrita(pastaDaCopia))) { contarCopia(`A cópia para a pasta ${pastaDaCopia.nome} está parada. Clique em Ler de novo para liberar.`); return; }
      await pastaDaCopia.gravar(COPIA, JSON.stringify({ easysku: 1, em: new Date().toISOString(), ciclos: historico.ciclos.dados(), planilha: await ler("livres.nome", "") }, null, 1));
      contarCopia(`Histórico copiado às ${hora()} para ${COPIA}, na pasta ${pastaDaCopia.nome}.`);
    } catch (e) { contarCopia(`Não deu para copiar o histórico para a pasta ${pastaDaCopia.nome}: ${e.message}.`); }
  }
  async function escolherCopia() {
    const p = await escolherPasta({ gravar: true, id: "copia" });
    if (!p?.handle) return;
    if (await p.existe(COPIA) && !await perguntar(`A pasta ${p.nome} já tem uma cópia do histórico, e ela será substituída pelo histórico deste navegador.\n\nSe a cópia é de outro computador ou navegador, escolha Não e use outra pasta, ou importe a cópia antes em Configurações.`, "Substituir a cópia que está na pasta?")) return;
    pastaDaCopia = p; await gravar("livres.copia", p.handle).catch(() => {});
    contarCopia(); await copiarHistorico(true);
  }
  ler("livres.copia").then((h) => { if (h?.queryPermission && !pastaDaCopia) pastaDaCopia = new Pasta({ handle: h, nome: h.name }); contarCopia(); }).catch(() => {});

  const semana = el("p.suave"), grafico = el("div.area-grafico");
  const busca = el("input", { type: "search", placeholder: "Digite o SKU ou parte dele", "aria-label": "Buscar SKU", autocomplete: "off" }), avisoBusca = situacao();
  const tabBusca = tabela({ pagina: 100, vazio: "Nenhum SKU com esse número.", colunas: [{ titulo: "SKU", classe: "codigo", valor: (i) => i.sku, ver: (i) => (i.cadastrado ? el("span.amarela", {}, i.sku) : i.sku) }, { titulo: "Situação", classe: "junto", valor: (i) => (i.cadastrado ? "Cadastrado" : "Livre") }, { titulo: "Processo", valor: (i) => i.proc }, { titulo: "Responsável", valor: (i) => i.resp }, { titulo: "Linha", classe: "num", valor: (i) => i.linha }, { titulo: "Copiar", valor: () => "", ver: (i) => botao("SKU", async () => { await copiarTexto(i.sku); mostrarAviso(`Copiado: ${i.sku}`); }, "pequeno") }] });
  const tabPessoas = tabela({ vazio: "Nenhum SKU cadastrado com responsável.", aoEscolher: verPessoa, colunas: [{ titulo: "Responsável", valor: (p) => p.nome }, { titulo: "Cadastrados", classe: "num", valor: (p) => p.itens.length }, { titulo: "Nesta semana", classe: "num", valor: (p) => p.semana }, { titulo: "Hoje", classe: "num", valor: (p) => p.hoje }] });
  const csvBuscaBt = botao("Baixar em CSV", () => baixar(montarCsv(["SKU", "SITUAÇÃO", "PROCESSO", "RESPONSÁVEL", "LINHA"], achados.map((i) => [i.sku, i.cadastrado ? "Cadastrado" : "Livre", i.proc, i.resp, i.linha])), `busca_sku_${carimbo()}.csv`));
  const conta = el("p.suave"), conteudo = el("div.pilha", { hidden: true }, cartoes, conta, el("div.dupla", {},
    el("section.quadro.pilha", {}, el("h2", {}, "Semana atual"), semana, grafico, el("div.linha", {}, botao("Processos por semana", verProcessos), botao("Relatório em Excel", () => exportar("completo")), botao("Excel simples", () => exportar("simples")), botao("Painel em HTML", () => exportar("painel")), botao("Recomeçar a semana", recomecar, "leve"))),
    el("section.quadro.pilha", {}, el("h2", {}, "Por responsável"), el("p", {}, "Clique em um nome para ver a lista de SKUs."), tabPessoas.raiz)),
  el("section.quadro.pilha", {}, el("h2", {}, "Buscar SKU"), el("div.linha", {}, el("div.cresce", {}, busca), csvBuscaBt), avisoBusca.raiz, tabBusca.raiz),
    podeGravarEmPasta && el("section.quadro.pilha", {}, el("h2", {}, "Cópia do histórico"), copiaTexto, el("div.linha", {}, copiaBt, pararCopiaBt)));

  let desenhar = () => {}, larguraVista = 0;
  new ResizeObserver(() => { if (grafico.clientWidth && grafico.clientWidth !== larguraVista) { larguraVista = grafico.clientWidth; desenhar(); } }).observe(grafico);

  async function lerSkus(origem) {
    const lidos = await lerCodigosLivres(await abrirLivro(new Uint8Array(await (await origem.obter()).arrayBuffer())));
    if (!lidos.mapa.size) throw new Error("a coluna A da guia que abre primeiro não tem nenhum SKU");
    return lidos;
  }
  const explicar = (e, qual) => (e.name === "NotFoundError" || e.name === "NotReadableError" ? `Não consegui abrir ${qual}. A planilha pode ter sido movida, apagada ou salva agora há pouco: tente de novo ou escolha o arquivo outra vez.` : `Não deu para ler ${qual}: ${e.message}.`);

  /** Lê a planilha e atualiza o histórico. aviso de erro sempre aparece; o de sucesso só quando a pessoa pediu. */
  async function atualizar(pedido) {
    if (!arquivo || lendo) return;
    lendo = true; if (pedido) aviso.dizer("Lendo a planilha…");
    try {
      if (arquivo.handle && await arquivo.handle.queryPermission({ mode: "read" }) !== "granted" && (!pedido || await arquivo.handle.requestPermission({ mode: "read" }) !== "granted")) { aviso.dizer(`Clique em Ler de novo para liberar a leitura de ${arquivo.nome}.`, "alerta"); lerBt.disabled = false; return; }
      const origem = arquivo, lidos = await lerSkus(origem);
      if (origem !== arquivo) return;
      dados = lidos;
      if (!historico.exemplo) { historico.ciclos.atualizar(new Set(dados.cadastrados.map((i) => i.sku)), dados.mapa); await historico.salvarHistorico(); }
      mostrar();
      await copiarHistorico(pedido);
      lerBt.disabled = false;
      aviso.dizer(`${arquivo.nome}, lida às ${hora()}.${arquivo.handle || historico.exemplo ? "" : " Neste navegador, para atualizar é preciso escolher o arquivo de novo."}`, "ok");
    } catch (e) { aviso.dizer(explicar(e, arquivo.nome), "erro"); } finally { lendo = false; }
  }

  function mostrar() {
    const s = historico.ciclos.situacao(), registros = historico.ciclos.registros, hoje = iso(new Date());
    novos = historico.ciclos.novosHoje(dados.cadastrados.map((i) => i.sku));
    conteudo.hidden = false; zona.mudar(arquivo.nome, "Clique ou solte outro arquivo para trocar.");
    n.livres.textContent = dados.livres.toLocaleString("pt-BR"); n.cadastrados.textContent = dados.cadastrados.length.toLocaleString("pt-BR");
    n.semana.textContent = s.total.toLocaleString("pt-BR"); n.hoje.textContent = s.hoje.toLocaleString("pt-BR");
    const r = resumir(historico.ciclos);
    n.mes.textContent = r.mes.toLocaleString("pt-BR"); n.previsao.textContent = r.previsao === null ? "-" : r.previsao.toLocaleString("pt-BR"); conta.textContent = contaDaPrevisao(r); conta.hidden = !conta.textContent;
    semana.textContent = `Semana ${s.numero}, começou em ${ddmm(s.inicio)}. ${s.faltam ? `Dia ${s.dia} de 7, ${s.faltam === 1 ? "falta 1 dia" : `faltam ${s.faltam} dias`} para fechar.` : "Último dia da semana."}`;
    const dias = Array.from({ length: 7 }, (_, i) => somarDias(hoje, i - 6)), todos = historico.ciclos.todas().flatMap((c) => c.entries || []);
    const itens = dias.map((d) => ({ rotulo: ddmm(d), valor: todos.filter((e) => e.date === d).length }));
    desenhar = () => { grafico.innerHTML = colunas({ itens, unidade: "SKUs", titulo: "SKUs cadastrados nos últimos 7 dias", largura: Math.max(250, grafico.clientWidth || 520), altura: 220 }); };
    desenhar();
    const daSemana = new Set(registros.map((e) => e.sku));
    tabPessoas.definir([...dados.porPessoa].map(([nomePessoa, itensDela]) => ({ nome: nomePessoa, itens: itensDela, semana: itensDela.filter((i) => daSemana.has(i.sku)).length, hoje: itensDela.filter((i) => novos.has(i.sku)).length })).sort((a, b) => b.itens.length - a.itens.length));
    procurar();
  }

  function procurar() {
    if (!dados) return;
    const termo = busca.value.trim();
    achados = termo ? buscarSku(dados.mapa, termo) : [...dados.cadastrados].reverse();
    tabBusca.definir(achados.slice(0, PROCURA));
    avisoBusca.dizer(termo ? `${plural(achados.length, "SKU encontrado", "SKUs encontrados")}${achados.length > PROCURA ? `, mostrando os primeiros ${PROCURA}. O CSV traz todos` : ""}.` : "Últimos cadastrados na planilha.");
    csvBuscaBt.disabled = !achados.length;
  }
  busca.addEventListener("input", comPausa(procurar, 100));

  function verPessoa(p) {
    const filtro = el("input", { type: "search", placeholder: "Filtrar por SKU ou processo", "aria-label": "Filtrar", autocomplete: "off" }), datas = new Map(historico.ciclos.todas().flatMap((c) => (c.entries || []).map((e) => [e.sku, e])));
    const quando = (i) => { const e = datas.get(i.sku); return e ? e.date : ""; };
    const t = tabela({ vazio: "Nada com esse filtro.", classeDaLinha: (i) => (novos.has(i.sku) ? "hoje" : ""), colunas: [{ titulo: "SKU", classe: "codigo", valor: (i) => i.sku }, { titulo: "Processo", valor: (i) => i.proc }, { titulo: "Cadastrado em", valor: quando, ver: (i) => { const e = datas.get(i.sku); return e ? ddmm(e.date) + (e.aprox ? " (aprox.)" : "") : "antes do histórico"; } }, { titulo: "Linha", classe: "num", valor: (i) => i.linha }] });
    const vistos = () => { const f = filtro.value.trim().toLowerCase(); return [...p.itens].reverse().filter((i) => `${i.sku} ${i.proc}`.toLowerCase().includes(f)); };
    filtro.addEventListener("input", () => t.definir(vistos()));
    t.definir(vistos());
    janela(p.nome, el("p.suave", {}, `${plural(p.itens.length, "SKU cadastrado", "SKUs cadastrados")}, ${p.hoje} hoje. As linhas em verde são de hoje.`), el("div.linha", {}, el("div.cresce", {}, filtro), botao("Copiar lista", async () => { const l = vistos().map((i) => `${i.sku}\t${i.proc}`); await copiarTexto(preparar_para_excel(l), l); mostrarAviso(`${plural(l.length, "SKU copiado", "SKUs copiados")} com o processo.`); }), botao("Baixar em CSV", () => baixar(montarCsv(["SKU", "PROCESSO", "RESPONSÁVEL", "DATA"], vistos().map((i) => [i.sku, i.proc, i.resp, quando(i)])), `skus_${p.nome.replace(/[^\p{L}\p{N}]+/gu, "_")}.csv`))), t.raiz);
  }

  function verProcessos() {
    const c = contarProcessos(historico.ciclos.todas());
    if (!c.linhas.length) { mostrarAviso("Ainda não há SKUs no histórico das semanas."); return; }
    const espaco = el("div.area-grafico"), t = tabela({ colunas: [{ titulo: "Processo", valor: (l) => l.processo }, { titulo: "Semanas ativas", classe: "num", valor: (l) => l.ativas }, { titulo: "SKUs", classe: "num", valor: (l) => l.total }, ...c.semanas.map((s, i) => ({ titulo: s, classe: "num", valor: (l) => l.porSemana[i], ver: (l) => l.porSemana[i] || "" }))] });
    t.definir(c.linhas);
    janela("Processos por semana", el("p.suave", {}, `${plural(c.linhas.length, "processo diferente", "processos diferentes")} e ${plural(c.total, "SKU", "SKUs")} em ${plural(c.semanas.length, "semana", "semanas")}.`), espaco, el("div.linha", {}, botao("Baixar em CSV", () => baixar(montarCsv(["PROCESSO", "SEMANAS ATIVAS", "SKUS", ...c.semanas], c.linhas.map((l) => [l.processo, l.ativas, l.total, ...l.porSemana])), "processos_por_semana.csv"))), t.raiz);
    espaco.innerHTML = colunas({ itens: c.semanas.map((s, i) => ({ rotulo: s, valor: c.unicosPorSemana[i] })), unidade: "processos", titulo: "Processos diferentes por semana", largura: Math.max(espaco.clientWidth, c.semanas.length * 52), altura: 240 });
  }

  async function exportar(tipo) {
    const semanas = historico.ciclos.todas(), base = `${historico.exemplo ? "exemplo_" : ""}cadastros_${carimbo()}`;
    if (!semanas.length) { mostrarAviso("Ainda não há semanas para exportar."); return; }
    const baixou = tipo === "painel" ? await baixar(new Blob([painelHtml(semanas)], { type: "text/html;charset=utf-8" }), `${base}.html`)
      : await baixar(new Blob([await relatorioExcel(semanas, tipo === "completo")], { type: TIPO_XLSX }), `${base}.xlsx`);
    if (baixou) mostrarAviso("Arquivo baixado.");
  }

  async function recomecar() {
    if (!dados || !await perguntar(`A contagem da semana ${historico.ciclos.situacao().numero} volta a zero a partir de agora, com ${plural(historico.ciclos.registros.length, "SKU registrado", "SKUs registrados")} até aqui. As semanas já fechadas continuam guardadas.`, "Recomeçar a semana?")) return;
    historico.ciclos.reiniciar(dados.cadastrados.map((i) => i.sku));
    await historico.salvarHistorico(); mostrar(); await copiarHistorico(true);
  }

  async function trocar(novo) {
    try { await lerSkus(novo); } catch (e) { aviso.dizer(explicar(e, novo.nome), "erro"); return; }   // arquivo errado não mexe no histórico
    if (historico.exemplo) await sairDoExemplo();
    const anterior = await ler("livres.nome");
    if (anterior && anterior !== novo.nome && historico.ciclos.iniciado) {
      const r = await perguntarSimNaoCancelar(`O histórico guardado é de ${anterior}, e agora você escolheu ${novo.nome}.\n\nSim: a planilha só mudou de nome, continuar o mesmo histórico.\nNão: é outra planilha, começar uma semana nova. As semanas fechadas continuam guardadas.`, "É a mesma planilha?");
      if (r === null) return;
      if (!r) historico.ciclos.encerrar();
    }
    arquivo = novo; dados = null; conteudo.hidden = true;
    await gravar("livres.nome", novo.nome);
    await gravar("livres.arquivo", novo.handle || null).catch(() => {});
    protegerDados();
    await atualizar(true);
  }

  async function verExemplo() {
    historico.entrarNoExemplo(); programar("0"); faixaExemplo.hidden = false;
    const bytes = await livresDeExemplo(), f = new File([bytes], "codigos_livres_de_exemplo.xlsx");
    arquivo = { nome: f.name, handle: null, obter: async () => f };
    await atualizar(true);
    doExemplo.mostrar({ antes: await abrirLivro(bytes), vazio: "As células amarelas são os SKUs que a equipe já cadastrou. É essa cor que o programa conta.", baixaveis: [{ rotulo: "Baixar a planilha de exemplo", nome: f.name, bytes }] });
  }
  async function sairDoExemplo() { await historico.sairDoExemplo(); await retomar(); }
  /** Volta para a planilha usada da última vez, se o navegador ainda tiver acesso a ela. */
  async function retomar() {
    faixaExemplo.hidden = true; doExemplo.esconder(); arquivo = null; dados = null; conteudo.hidden = true; lerBt.disabled = true; aviso.dizer("");
    zona.mudar("Escolher a planilha de códigos livres", "Coluna A com o SKU, B com o processo e C com o responsável. SKU cadastrado é a célula pintada de amarelo.");
    const guardado = await ler("livres.arquivo");
    intervalo.value = await ler("livres.intervalo", "0"); programar(intervalo.value);
    if (guardado?.getFile) { arquivo = deHandle(guardado); lerBt.disabled = false; zona.mudar(arquivo.nome, "Clique ou solte outro arquivo para trocar."); await atualizar(false); }
  }
  function programar(minutos) { clearInterval(relogio); if (Number(minutos)) relogio = setInterval(() => { if (arquivo?.handle && !historico.exemplo) atualizar(false); }, Number(minutos) * 60000); }

  historico.aoMudarHistorico(() => { faixaExemplo.hidden = !historico.exemplo; });
  addEventListener("keydown", (e) => { if (e.key === "F5" && !e.ctrlKey && arquivo && raiz.offsetParent && !document.querySelector("dialog[open]")) { e.preventDefault(); atualizar(true); } });
  const doExemplo = quadroDePlanilha("A planilha que o programa leu para montar os números acima. Baixe, pinte mais SKUs de amarelo e solte aqui em cima para ver a conta mudar.");
  const raiz = tela({ nome, frase, uso, aoExemplo: verExemplo, passos: ["Escolha a planilha. No Chrome e no Edge ela é lembrada e pode ser relida sozinha.", "Na primeira leitura começa a semana 1: o que já está amarelo é o ponto de partida. Os SKUs pintados depois disso contam como cadastrados na semana.",
    "Depois de 7 dias a semana fecha, vai para o histórico e a próxima começa. A contagem só anda quando a planilha é lida: os SKUs pintados com o site fechado entram na data da próxima leitura.", "O histórico fica só neste navegador. Faça um backup em Configurações de vez em quando."] },
  faixaExemplo, zona.raiz, el("div.linha.campos", {}, campo("Leitura automática", intervalo), lerBt), aviso.raiz, doExemplo.faixa, conteudo, doExemplo.raiz);
  /** Quem já usou a ferramenta volta para a própria planilha; quem chega agora vê o exemplo. */
  const comecar = async () => { if (historico.ciclos.iniciado || await ler("livres.nome")) await retomar(); else await verExemplo(); };
  return { raiz, exemplo: verExemplo, comecar, aoMostrar() {
    if (historico.exemplo && !(arquivo && !arquivo.handle && dados)) verExemplo();
    else if (!historico.exemplo && !faixaExemplo.hidden) retomar();
    else if (dados) mostrar();
  } };
}
