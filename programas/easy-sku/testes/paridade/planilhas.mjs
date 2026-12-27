// Ficha de produto, códigos livres, semanas e relatórios: usa planilhas montadas na hora, com dados inventados.
import { readFileSync } from "node:fs";
import { criarXlsx } from "../../js/nucleo/xlsx.js";
import { abrirLivro, corrigirXml, andarFormula } from "../../js/nucleo/livro.js";
import { abrirZip } from "../../js/nucleo/zip.js";
import { Conferente, lerFicha, correcoes, conferirGravacao, criarBuscaDeCategoria, acharGuia, CAMPOS, MODELO_PADRAO } from "../../js/nucleo/ficha.js";
import { lerCodigosLivres, buscarSku, amarelo } from "../../js/nucleo/livres.js";
import { Ciclos, contarProcessos, lerHistorico, periodo } from "../../js/nucleo/ciclos.js";
import { novoRelatorio, acrescentarProblema, lerProblemas } from "../../js/nucleo/docx.js";
import { livresDeExemplo, historicoDeExemplo } from "../../js/exemplos/planilhas.js";
import { fichaDeExemplo, GUIAS } from "../../js/exemplos/ficha.js";
import { aparencia, numeroNaTela, refazerConta } from "../../js/nucleo/aparencia.js";
import { lerCsv, textoCsv } from "../../js/nucleo/csv.js";
import { resumir } from "../../js/nucleo/resumo.js";
import { regras } from "../../js/exemplos/regras.js";

const caso = (n) => readFileSync(new URL(`../casos/${n}`, import.meta.url));

export default async function (conferir) {
  // ---------- gravar em células: o defeito mais perigoso do programa original ----------
  const vazia = corrigirXml('<row r="7"><c r="G7" s="1"/><c r="H7" s="3"/><c r="I7" s="4" t="inlineStr"><is><t>fica</t></is></c></row>', new Map([["7,8", "Tubos & Conexões"]]));
  conferir("gravar", vazia.xml, '<row r="7"><c r="G7" s="1"/><c r="H7" s="3" t="str"><v>Tubos &amp; Conexões</v></c><c r="I7" s="4" t="inlineStr"><is><t>fica</t></is></c></row>');

  const categoria = criarBuscaDeCategoria(lerCsv(caso("categorias.csv")));
  for (const c of JSON.parse(caso("categorias.json"))) conferir("categoria", categoria(c.texto), c.esperado, c.texto);
  conferir("guia", acharGuia([{ nome: "Capa" }, { nome: " básicos (preencher)" }], "Básicos")?.nome, " básicos (preencher)");

  // ---------- ficha inteira ----------
  const livro = await abrirLivro(await fichaDeExemplo()), ficha = await lerFicha(livro, MODELO_PADRAO), ligados = new Set(CAMPOS.map((c) => c.id)), conferente = new Conferente(regras());
  const linhas = [];
  for (let n = 7; n <= 56; n++) { const l = conferente.linha(ficha, n, ligados); if (l) linhas.push(l); }
  conferir("ficha", linhas.map((l) => [l.erro, l.mudou, l.semCategoria]), [[false, true, true], [false, true, false], [false, true, true], [false, false, false], [true, true, true], [true, true, true], [false, true, false], [false, true, true], [false, true, true], [false, true, true]]);
  conferir("ficha", linhas[0].depois, { longa: "TORNEIRA GOURMET PARA COZINHA, BICA MOVEL CROMADA AQUALUME", curta: "TORNEIRA GOURMET BICA MOVEL CROMADA AQUA", ecommerce: "Torneira Gourmet Para Cozinha Bica Móvel Cromada AQUALUME", ncm: "8481.80.19", cest: "10.079.00", categoria: "Torneiras para Cozinha" });
  const trocas = correcoes(linhas, ligados, ficha, MODELO_PADRAO), salvo = await livro.corrigir(trocas), depois = await lerFicha(await abrirLivro(salvo.bytes), MODELO_PADRAO);
  const relidas = linhas.map((l) => conferente.linha(depois, l.linha, new Set()).antes);
  linhas.forEach((l, i) => conferir("ficha gravada", relidas[i], Object.fromEntries(CAMPOS.map(({ id }) => [id, l.depois[id].includes("!!") ? l.antes[id] : l.depois[id]])), `linha ${l.linha}`));
  const pedidas = [...trocas.values()].reduce((n, m) => n + m.size, 0);
  conferir("gravação conferida", [await conferirGravacao(salvo.bytes, trocas), (await conferirGravacao(await fichaDeExemplo(), trocas)).length], [[], pedidas]);
  conferir("gravação conferida", (await conferirGravacao(await fichaDeExemplo(), new Map([[ficha.guias.ecommerce, new Map([["7,8", "outra coisa"]])]]))), [`${GUIAS.ecommerce}!H7`]);
  const estranha = await livro.corrigir(new Map([[ficha.guias.ecommerce, new Map([["5,9", "sino_x0007_aqui"], ["6,9", "tem _x0041_ no texto"]])]])), lida = await lerFicha(await abrirLivro(estranha.bytes), MODELO_PADRAO);
  conferir("caractere de controle", [lida.ecommerce.get(5)[8].texto, lida.ecommerce.get(6)[8].texto], ["sino_x0007_aqui", "tem _x0041_ no texto"], "texto literal continua literal");
  const cru = abrirZip(await fichaDeExemplo()), parteDela = ficha.guias.ecommerce.parte, comSino = corrigirXml(await cru.texto(parteDela), new Map([["5,9", "SINO"]])).xml.replace("<v>SINO</v>", "<v>torneira_x0007_gourmet \u{1F600} aqualume_xD83D_</v>");
  const livroSino = await abrirLivro(await cru.regravar(new Map([[parteDela, new TextEncoder().encode(comSino)]]))), fichaSino = await lerFicha(livroSino, MODELO_PADRAO), linhaSino = conferente.linha(fichaSino, 7, ligados), trocasSino = correcoes([linhaSino], ligados, fichaSino, MODELO_PADRAO);
  conferir("caractere de controle", [linhaSino.depois.ecommerce, await conferirGravacao((await livroSino.corrigir(trocasSino)).bytes, trocasSino)], ["Torneira Gourmet \u{1F600} AQUALUME", []]);
  conferir("só as células corrigidas mudam", abrirZip(salvo.bytes).nomes, abrirZip(await fichaDeExemplo()).nomes);

  // ---------- a ficha de exemplo e a planilha na tela ----------
  conferir("ficha: guias", livro.guias.map((g) => g.nome), Object.values(GUIAS));
  const cabecalho = async (n, l) => (await livro.ler(livro.guias[n], { de: l, ate: l })).get(l).map((c) => c?.texto || ""), daLoja = await cabecalho(3, 4), titulos = daLoja.filter(Boolean);
  conferir("ficha: colunas do e-commerce", [titulos.length, daLoja[7], daLoja[8], daLoja[49], daLoja[244], daLoja[247], daLoja[264]], [260, "Categoria", "Descrição do Produto no Site", "Prática Sustentável", "Floração", "Cadastro", "Observações"]);
  conferir("ficha: motivos", [linhas[0].notas.longa, linhas[0].notas.ncm, linhas[1].notas.ecommerce], [["Saíram os sinais proibidos: ( )", "Saíram os acentos.", "Passou para maiúsculas.", "Ganhou a marca no final."], ["Os pontos foram para o lugar certo."], ["Passou a ter iniciais maiúsculas.", "Saíram os espaços repetidos.", "A marca foi para o final."]]);
  conferir("ficha: toda correção tem motivo", linhas.flatMap((l) => CAMPOS.filter(({ id }) => l.antes[id] !== l.depois[id] && !l.notas[id]?.length).map(({ id }) => `${l.linha} ${id}`)), []);
  conferir("ficha: linha de cada guia", [trocas.get(ficha.guias.basicos).has("7,5"), trocas.get(ficha.guias.ecommerce).has("5,9"), [...trocas.get(ficha.guias.ecommerce).keys()].every((k) => Number(k.split(",")[0]) < 15)], [true, true, true], "o produto da linha 7 está na linha 5 do e-commerce");
  const pasta = await abrirZip(salvo.bytes).texto("xl/workbook.xml");
  conferir("ficha: recalcula ao abrir", [(pasta.match(/fullCalcOnLoad="1"/g) || []).length, (pasta.match(/<calcPr/g) || []).length], [1, 1]);
  const vis = await aparencia(livro, ficha.guias.basicos), ecom = await aparencia(livro, ficha.guias.ecommerce);
  conferir("aparência", [vis.congelar.linhas, ecom.congelar.linhas, vis.links.get("B1"), vis.altura(2) < 14, vis.altura(7) >= 14], [6, 4, GUIAS.menu, true, true]);
  conferir("aparência: número", [numeroNaTela(0.0325, "0.00%"), numeroNaTela(1234.5, "#,##0.00"), numeroNaTela(700101, "")], ["3,25%", "1.234,50", "700101"]);
  conferir("conta refeita", [refazerConta("LEN(E7)", () => "ÁGUA"), refazerConta('IF(\'A B\'!L7="","",\'A B\'!L7)', (g, c, l) => `${g}|${c}|${l}`)], ["4", "A B|L|7"]);
  conferir("fórmula repetida", [andarFormula("IF(E7=\"E7\",$E$7,'G1'!F$2+LOG10(A1))", 3, 1), andarFormula("SUM(A1:B2)", 1, 0)], ["IF(F10=\"E7\",$E$7,'G1'!G$2+LOG10(B4))", "SUM(A2:B3)"]);

  // ---------- arquivos que não servem ----------
  const falha = async (bytes) => { try { await abrirLivro(bytes); return "abriu"; } catch (e) { return e.message.slice(0, 32); } };
  conferir("recusa", await falha(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])), "o arquivo está no formato antigo");
  conferir("recusa", await falha(new TextEncoder().encode("a;b")), "o arquivo não é uma planilha .xl");
  conferir("recusa", await falha(salvo.bytes.slice(0, 500)), "o arquivo está incompleto ou dan");

  // ---------- códigos livres ----------
  const agora = new Date(2026, 5, 10, 9), dados = await lerCodigosLivres(await abrirLivro(await livresDeExemplo(agora)));
  conferir("livres", [dados.cadastrados.length, dados.livres, dados.porPessoa.size], [940, 160, 4]);
  conferir("busca de SKU", buscarSku(dados.mapa, "0020").map((i) => i.sku).slice(0, 2), ["700209", "700208"]);
  conferir("amarelo", [{ rgb: "FFFF00" }, { rgb: "FFC000" }, { rgb: "92D050" }, { tema: 7, tom: 0.4 }, { tema: 7, tom: -0.75 }, { indice: 13 }, { indice: 10 }, null].map((c) => amarelo(c)), [true, true, false, true, false, true, false, false]);

  // ---------- semanas ----------
  const mapa = new Map(["1", "2", "3", "4", "5"].map((s) => [s, { resp: "Ana", proc: `P${s}` }])), dia = (d) => new Date(2026, 0, d, 10), c = new Ciclos();
  c.atualizar(new Set(["1"]), mapa, dia(1));
  conferir("semana", [c.registros.length, c.situacao(dia(1)).numero], [0, 1], "a primeira leitura é o ponto de partida");
  c.atualizar(new Set(["1", "2"]), mapa, dia(3)); c.atualizar(new Set(["1", "2"]), mapa, dia(4));
  conferir("semana", c.registros, [{ date: "2026-01-03", sku: "2", resp: "Ana", proc: "P2" }]);
  conferir("semana", [...c.novosHoje(["1", "2"], dia(4))], [], "nada novo no dia 4");
  c.atualizar(new Set(["1", "2", "3"]), mapa, dia(10));
  conferir("semana fechada", c.arquivo, [{ cycle_num: 1, start: "2026-01-01", end: "2026-01-07", entries: [{ date: "2026-01-03", sku: "2", resp: "Ana", proc: "P2" }, { date: "2026-01-07", sku: "3", resp: "Ana", proc: "P3", aprox: true }] }]);
  conferir("semana nova", [c.ativo.cycle_num, c.ativo.start, c.registros.length], [2, "2026-01-10", 0]);
  c.atualizar(new Set(["1", "2", "3", "4"]), mapa, dia(16));
  conferir("sétimo dia ainda é da semana", [c.ativo.cycle_num, c.registros.length], [2, 1]);
  c.encerrar(dia(16));
  conferir("trocar de planilha", [c.iniciado, c.arquivo.length, c.todas().length], [false, 2, 2]);
  c.atualizar(new Set(["5"]), mapa, dia(16));
  conferir("trocar de planilha", [c.ativo.cycle_num, c.registros.length], [3, 0]);
  conferir("período", periodo({ start: "2026-02-26", end: "EM ANDAMENTO" }), ["26/02", "04/03"]);
  conferir("importar do programa", [Object.keys(lerHistorico({ cycle_num: 2, start: "2026-01-01", baseline: [], entries: [] })), Object.keys(lerHistorico([{ cycle_num: 1, start: "2026-01-01", end: "x", entries: [] }])), Object.keys(lerHistorico({ a: 1 }))], [["ativo"], ["arquivo"], []]);

  // ---------- relatórios ----------
  const historico = new Ciclos(historicoDeExemplo(agora)), semanas = historico.todas(), procs = contarProcessos(semanas);
  conferir("processos", [procs.semanas.length, procs.total], [9, 940]);

  // ---------- painel: dia, semana, mês, média e previsão ----------
  const r = (lista) => new Ciclos(lista), ent = (...datas) => datas.map((date, i) => ({ date, sku: String(i) })), em = (a, m, d) => new Date(a, m - 1, d, 10);
  const conta = resumir(r({ arquivo: [{ start: "2026-01-20", end: "2026-01-26", entries: ent("2026-01-20", "2026-01-22") }, { start: "2026-01-27", end: "2026-01-28", entries: ent("2026-01-27") }, { start: "2026-01-29", end: "2026-02-04", entries: ent("2026-01-31", "2026-02-01", "2026-02-04") }],
    ativo: { cycle_num: 4, start: "2026-02-05", baseline: [], entries: ent("2026-02-06", "2026-02-07", "2026-02-07") } }), em(2026, 2, 7));
  conferir("painel: números", [conta.hoje, conta.ontem, conta.semana, conta.dia, conta.mes], [2, 1, 3, 3, 5]);
  conferir("painel: média só das semanas completas", [conta.media, conta.fechadas], [2.5, 2]);
  conferir("painel: previsão", conta.previsao, 7);
  const semana = (n, inicio, hoje) => resumir(r({ ativo: { start: inicio, baseline: [], entries: ent(...Array(n).fill(inicio)) } }), hoje);
  conferir("painel: previsão nas pontas", [semana(0, "2026-02-05", em(2026, 2, 7)).previsao, semana(4, "2026-02-05", em(2026, 2, 7)).previsao, semana(9, "2026-02-05", em(2026, 2, 11)).previsao, semana(9, "2026-02-05", em(2026, 2, 12)).previsao, semana(9, "2026-02-05", em(2026, 2, 12)).vencida], [null, 9, 9, null, true]);
  const cedo = (n, dia) => resumir(r({ arquivo: [{ start: "2026-01-29", end: "2026-02-04", entries: ent(...Array(50).fill("2026-01-30")) }], ativo: { start: "2026-02-05", baseline: [], entries: ent(...Array(n).fill("2026-02-05")) } }), em(2026, 2, dia));
  conferir("painel: previsão no começo da semana", [cedo(20, 5).previsao, cedo(0, 6).previsao, cedo(60, 6).previsao, cedo(20, 7).previsao, semana(20, "2026-02-05", em(2026, 2, 5)).previsao], [50, 50, 60, 47, null], "20 SKUs no dia 1 não viram 140");
  const doExemplo = historicoDeExemplo(agora).arquivo[0].entries, porDia = (d) => doExemplo.filter((e) => new Date(`${e.date}T00:00:00Z`).getUTCDay() === d).length;
  conferir("exemplo: domingo é o dia mais fraco", [0, 1, 2, 3, 4, 5, 6].every((d) => porDia(0) <= porDia(d)), true);
  const vazio = resumir(new Ciclos(), agora);
  conferir("painel: sem histórico", [vazio.hoje, vazio.semana, vazio.mes, vazio.media, vazio.previsao, vazio.dias.length], [0, 0, 0, null, null, 14]);


  let doc = await novoRelatorio("Loja & Cia", agora);
  conferir("word", await lerProblemas(doc), []);
  doc = (await acrescentarProblema(doc, { titulo: "foto trocada", descricao: "a foto é <outra>" })).bytes;
  const segundo = await acrescentarProblema(doc, { titulo: "NCM", descricao: "falta um dígito", imagem: { dados: new Uint8Array([1, 2, 3]), largura: 10, altura: 5 } });
  conferir("word", await lerProblemas(segundo.bytes), ["FOTO TROCADA", "NCM"]);
  const xml = await abrirZip(segundo.bytes).texto("word/document.xml");
  conferir("word", [xml.includes("Identificamos que a foto é &lt;outra&gt;."), xml.includes("Também foi identificado que falta um dígito."), /<w:sectPr>.*<\/w:body>/.test(xml)], [true, true, true]);
  conferir("csv", textoCsv(["A"], [["=1+1"], ["-5"], ['a;"b"']]), 'A\r\n\'=1+1\r\n-5\r\n"a;""b"""\r\n');
}
