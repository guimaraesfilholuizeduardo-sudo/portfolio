// node testes/navegador/telas.mjs      usa cada ferramenta como uma pessoa usaria, no Chromium
import { readFile } from "node:fs/promises";
import { abrirSite } from "../../../../testes/navegador/comum.mjs";
import { abrirLivro } from "../../js/nucleo/livro.js";
import { abrirZip } from "../../js/nucleo/zip.js";
import { lerProblemas } from "../../js/nucleo/docx.js";
import { lerCsv } from "../../js/nucleo/csv.js";
import { criarXlsx } from "../../js/nucleo/xlsx.js";
import { fichaDeExemplo } from "../../js/exemplos/ficha.js";
import { FERRAMENTAS } from "../../js/registro.js";

let certos = 0; const falhas = [];
const conferir = (nome, obtido, esperado) => { const a = JSON.stringify(obtido), b = JSON.stringify(esperado); if (a === b) certos++; else falhas.push(`${nome}\n   saiu     ${a}\n   esperado ${b}`); };
const site = await abrirSite({ pagina: "programas/easy-sku/programa.html" }), { pg, base, erros } = site;
const ir = async (id) => { await pg.evaluate((h) => { location.hash = h; }, id); await pg.waitForSelector(".painel.ativo .ferramenta, .painel.ativo .inicio"); };
const ativo = (s) => pg.locator(`.painel.ativo ${s}`), clicar = (t) => pg.locator(".painel.ativo").getByRole("button", { name: t, exact: true }).click(), situacao = () => ativo(".situacao").allTextContents();
const baixado = async (acao) => { const [d] = await Promise.all([pg.waitForEvent("download"), acao()]); return { nome: d.suggestedFilename(), bytes: new Uint8Array(await readFile(await d.path())) }; };
const temTexto = async (t) => { try { await pg.locator('.painel.ativo').getByText(t).first().waitFor({ timeout: 5000 }); return true; } catch { return false; } };

// Pastas e arquivos "do computador": o armazenamento privado do navegador tem a mesma interface das pastas de verdade.
await pg.evaluate(() => {
  window.__pasta = async (nome) => (await navigator.storage.getDirectory()).getDirectoryHandle(nome, { create: true });
  window.__gravar = async (pasta, nome, bytes) => { const h = await (await window.__pasta(pasta)).getFileHandle(nome, { create: true }), w = await h.createWritable(); await w.write(new Uint8Array(bytes)); await w.close(); return h; };
  window.__ler = async (pasta, nome) => [...new Uint8Array(await (await (await (await window.__pasta(pasta)).getFileHandle(nome)).getFile()).arrayBuffer())];
  window.showOpenFilePicker = async () => [window.__proximo]; window.showDirectoryPicker = async () => window.__proximaPasta;
  for (const T of [FileSystemFileHandle, FileSystemDirectoryHandle]) { T.prototype.queryPermission = async () => "granted"; T.prototype.requestPermission = async () => "granted"; }
});
const preparar = (nome, bytes) => pg.evaluate(async ([n, b]) => { window.__proximo = await window.__gravar("arquivos", n, b); }, [nome, [...bytes]]);

// ---------- cada ferramenta já abre com o exemplo, sem clicar em nada, e a planilha espera o clique ----------
const chegando = await site.ctx.browser().newContext({ viewport: { width: 1440, height: 900 } }), nova = await chegando.newPage(); await nova.goto(base + "programas/easy-sku/programa.html");
nova.on("pageerror", (e) => erros.push(String(e))); const naNova = (s) => nova.locator(`.painel.ativo ${s}`);
const PRONTO = { "descricao-longa": "50 descrições prontas", "descricao-curta": "50 descrições prontas", "descricao-ecommerce": "50 descrições prontas", "planilha-analyzer": "10 produtos lidos", ncm: "6 códigos conferidos", cest: "6 códigos conferidos", "consulta-rapida": / de \d+ registros/, "cods-livres": "codigos_livres_de_exemplo.xlsx, lida às", "process-localizator": "2 planilhas encontradas", "relatorios-de-erro": "relatório de exemplo", "banco-de-macros": "3 macros de exemplo" };
conferir("todas as ferramentas têm o exemplo conferido", FERRAMENTAS.map((f) => f.id).filter((id) => id !== "configuracoes" && !PRONTO[id]), []);
for (const [id, texto] of Object.entries(PRONTO)) {
  await nova.evaluate((h) => { location.hash = h; }, id);
  conferir(`${id}: abre com o exemplo`, await naNova("").getByText(texto).first().waitFor({ timeout: 8000 }).then(() => true, () => false), true);
  conferir(`${id}: abre no alto`, await nova.evaluate(() => document.querySelector("#area").scrollTop), 0);
  if (await naNova(".faixa-planilha").count() && !/consulta/.test(id)) {
    await naNova(".faixa-planilha").waitFor(); conferir(`${id}: a planilha começa fechada`, await naNova(".planilha-exemplo").isVisible(), false);
    await naNova("button:text-is('Ver a planilha')").click(); await naNova(".planilha-exemplo .grade td").first().waitFor();
    await naNova("button:text-is('Esconder a planilha')").click(); conferir(`${id}: a planilha fecha`, await naNova(".planilha-exemplo").isVisible(), false);
  }
}
await nova.evaluate(() => { location.hash = "descricao-longa"; }); await naNova("button:text-is('Limpar')").click();
for (const id of ["descricao-curta", "descricao-longa"]) { await nova.evaluate((h) => { location.hash = h; }, id); await nova.waitForTimeout(300); conferir(`${id}: continua limpa depois do Limpar`, [await naNova("textarea").first().inputValue(), await naNova(".faixa-planilha").isVisible()], ["", false]); }
await nova.evaluate(() => { location.hash = "ncm"; }); await naNova("textarea").first().click(); await nova.keyboard.press("End");
await naNova("textarea").first().evaluate((t) => { const d = new DataTransfer(); d.setData("text/plain", "84818019"); t.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); });
conferir("colar troca o exemplo inteiro", await naNova("textarea").first().inputValue(), "84818019");
conferir("o resultado e a planilha do exemplo saem junto", [await naNova("textarea").nth(1).inputValue(), await naNova(".faixa-planilha").isVisible()], ["", false]);
await nova.evaluate(() => { location.hash = "cest"; }); await nova.waitForTimeout(400); await naNova("textarea").first().click(); await nova.keyboard.type("1007900");
conferir("digitar também troca o exemplo", await naNova("textarea").first().inputValue(), "1007900");
await nova.evaluate(() => { location.hash = "banco-de-macros"; }); for (let i = 0; i < 3; i++) { await naNova("tbody button:text-is('Remover')").first().click(); await nova.locator(".dialogo").getByRole("button", { name: "Sim" }).click(); await nova.waitForTimeout(150); }
await nova.reload(); await nova.waitForTimeout(600); conferir("macros removidas não voltam", await naNova("td.vazio").count(), 1);
await chegando.close();

// ---------- lote ----------
await ir("descricao-longa");
await ativo("textarea").first().click();
await pg.evaluate(() => navigator.clipboard.writeText('"Lâmpada LED\n(nova)"\r\nTorneira Aqualume - cromada\r\n'));
await pg.keyboard.press("Control+V"); await pg.keyboard.press("Control+Enter");
conferir("colar do Excel e Ctrl+Enter", (await ativo("textarea").nth(1).inputValue()).split("\n"), ["LAMPADA LED NOVA AQUALUME", "TORNEIRA CROMADA AQUALUME"]);
await clicar("Copiar resultado"); await pg.locator(".aviso").waitFor();
conferir("copiar", (await pg.evaluate(() => navigator.clipboard.readText())).trim().split(/\r?\n/), ["LAMPADA LED NOVA AQUALUME", "TORNEIRA CROMADA AQUALUME"]);
await ativo("textarea").first().fill(Array.from({ length: 60 }, (_, i) => `produto ${i}`).join("\n")); await clicar("Processar");
conferir("limite de linhas avisado", (await situacao())[0].includes("da linha 51 em diante nada foi processado"), true);
await ir("ncm"); await ativo("textarea").first().fill("84818019\n123"); await clicar("Processar");
conferir("NCM", (await ativo("textarea").nth(1).inputValue()).split("\n"), ["8481.80.19", "!! DIGITOS INSUFICIENTES  [123]"]);
conferir("NCM com erro marcado", await ativo(".marcada").allTextContents(), ["2"]);

// ---------- a planilha do exemplo: aparece com o exemplo, baixa os dois lados e some no Limpar ----------
for (const [id, linhas, coluna] of [["descricao-longa", 50, 3], ["descricao-curta", 50, 3], ["descricao-ecommerce", 50, 3], ["cest", 6, 3], ["ncm", 6, 3]]) {
  await ir(`${id}/exemplo`); await ativo(".faixa-planilha").waitFor(); await clicar("Ver a planilha"); await ativo(".planilha-exemplo .grade td").first().waitFor();
  const saidas = (await ativo("textarea").nth(1).inputValue()).split("\n"), entradas = (await ativo("textarea").first().inputValue()).split("\n");
  const [antes, depois] = [await baixado(() => clicar("Baixar como chegou")), await baixado(() => clicar("Baixar planilha corrigida"))];
  const lidas = async (bytes) => { const l = await abrirLivro(bytes), f = await l.ler(l.guias[0]); return Array.from({ length: linhas }, (_, i) => f.get(i + 2)[coluna - 1].texto); };
  conferir(`${id}: planilha como chegou`, await lidas(antes.bytes), entradas);
  conferir(`${id}: planilha corrigida`, await lidas(depois.bytes), saidas.map((t, i) => (t.startsWith("!!") ? entradas[i] : t)));
  await clicar("Limpar"); conferir(`${id}: some no Limpar`, await ativo(".planilha-exemplo").isVisible(), false);
}

// ---------- guias: o mesmo texto nas três descrições ----------
await ir("descricao-longa"); await ativo("textarea").first().fill("Torneira Aqualume - cromada");
await ativo(".guias").getByText("E-commerce").click(); await pg.waitForFunction(() => location.hash === "#descricao-ecommerce"); await pg.waitForSelector(".painel.ativo .ferramenta");
await pg.waitForFunction(() => document.querySelectorAll(".painel.ativo textarea")[1]?.value.includes("AQUALUME") && document.querySelectorAll(".painel.ativo textarea")[1].value.includes("Cromada"), null, { timeout: 5000 }).catch(() => {});
conferir("o texto acompanha a guia", [await ativo("textarea").first().inputValue(), await ativo("textarea").nth(1).inputValue()], ["Torneira Aqualume - cromada", "Torneira - Cromada AQUALUME"]);
await pg.locator(".menu .item", { hasText: "NCM e CEST" }).click(); await pg.waitForFunction(() => location.hash === "#ncm");
await pg.locator(".menu .item", { hasText: "Descrições" }).click(); await pg.waitForFunction(() => location.hash === "#descricao-ecommerce");
await pg.locator(".menu .item[aria-current]", { hasText: "Descrições" }).waitFor();
conferir("o menu volta para a guia de antes", await pg.locator(".menu .item[aria-current]").allTextContents(), ["Descrições"]);

// ---------- configurações valem nas outras telas ----------
await ir("configuracoes");
await preparar("marcas.csv", Buffer.from("ID;NOME\n1;MARCA ÚNICA\n"));
await ativo("button:text-is('Carregar CSV')").first().click();
conferir("lista carregada", await temTexto("Em uso: marcas.csv, com 1 linha"), true);
await ativo("select").selectOption("manter"); await ativo("label.marcar").filter({ hasText: "Manter o ponto" }).locator("input").check();
await ir("descricao-curta"); await ativo("textarea").first().fill("cerâmica 2.5mm marca única (azul)"); await clicar("Processar");
conferir("lista e acentos em uso", await ativo("textarea").nth(1).inputValue(), "CERÂMICA 2.5MM AZUL MARCA ÚNICA");
await ir("consulta-rapida"); await ativo("input[type=search]").first().fill("uni"); await pg.waitForTimeout(200);
conferir("consulta sem resultado", await ativo("td.vazio").count(), 1);
await ativo("input[type=search]").first().fill("úni"); await pg.waitForTimeout(200);
conferir("consulta", await ativo("section").first().locator("tbody td.texto").allTextContents(), ["MARCA ÚNICA"]);
await ir("configuracoes"); await ativo("select").selectOption("tirar"); await ativo("label.marcar").filter({ hasText: "Manter o ponto" }).locator("input").uncheck(); await clicar("Voltar para a lista de exemplo");

await ativo("label.marcar").filter({ hasText: "Medidas em minúsculas" }).locator("input").uncheck(); await temTexto("Salvo.");
await ir("descricao-ecommerce"); await ativo("textarea").first().fill("piso 60x60cm"); await clicar("Processar"); await pg.waitForFunction(() => /60x60cm/i.test(document.querySelectorAll(".painel.ativo textarea")[1]?.value || ""));
conferir("medidas: opção desligada", await ativo("textarea").nth(1).inputValue(), "Piso 60X60Cm");
await ir("configuracoes"); await ativo("label.marcar").filter({ hasText: "Medidas em minúsculas" }).locator("input").check(); await temTexto("Salvo.");
await ir("descricao-ecommerce"); await ativo("textarea").first().fill("piso 60x60cm azul"); await clicar("Processar"); await pg.waitForFunction(() => /azul/i.test(document.querySelectorAll(".painel.ativo textarea")[1]?.value || ""));
conferir("medidas: opção ligada", await ativo("textarea").nth(1).inputValue(), "Piso 60x60cm Azul");
await ir("configuracoes");

// ---------- analyzer ----------
await ir("planilha-analyzer"); await ativo(".contadores b").first().waitFor();
await temTexto("10 produtos lidos");
const abas = () => ativo(".abas-planilha button"), celula = () => ativo(".planilha").locator("[aria-live], .porque").first().textContent();
conferir("planilha: abas", await abas().allTextContents(), ["MENU", "INFORMAÇÕES DA EMPRESA", "BÁSICOS, FISCAIS, COMERCIAIS29", "DADOS E-COMMERCE E APRESENTAÇÃO11"]);
conferir("planilha: primeira correção", /\(cromada\).*TORNEIRA GOURMET.*Saíram os acentos/s.test(await celula()), true);
await ativo("button:text-is('Corrigida')").click();
conferir("planilha: corrigida", (await ativo(".grade").textContent()).includes("MOVEL CROMADA AQUALUME"), true);
await abas().nth(3).click(); await ativo("button:text-is('Próxima correção')").click();
conferir("planilha: próxima fica na aba", /30 de 40/.test(await ativo(".planilha").textContent()), true);
await ativo("button:text-is('Como chegou')").click();
conferir("planilha: como chegou", (await ativo(".grade").textContent()).includes("MOVEL CROMADA AQUALUME"), false);
const chegou = await baixado(() => clicar("Baixar a ficha como chegou"));
conferir("ficha como chegou", (await abrirLivro(chegou.bytes)).guias.length, 4);
await clicar("Ver em lista");
conferir("analyzer", await ativo(".contadores b").allTextContents(), ["10", "9", "2", "7", "1"]);
await ativo(".contadores button").nth(2).click();
conferir("filtro de erros", await ativo("tbody tr:visible").count(), 2);
await ativo("tbody tr:visible").first().click();
conferir("detalhe", (await pg.locator("dialog[open]").textContent()).includes("!! DIGITOS INSUFICIENTES [853952]"), true);
await pg.keyboard.press("Escape");
await ativo("input[placeholder='48210']").fill("48210"); await ativo("input[placeholder='Nome do fornecedor']").fill("Casa / Lar");
const corrigida = await baixado(() => clicar("Baixar planilha corrigida"));
conferir("nome do arquivo", corrigida.nome, "48210_CASA_LAR.xlsx");
const lerCelula = async (bytes, guia, linha, coluna) => { const l = await abrirLivro(bytes); return (await l.ler(l.guias[guia], { de: linha, ate: linha, colunas: coluna })).get(linha)?.[coluna - 1]?.texto; };
const relatorio = await baixado(() => clicar("Baixar relatório em CSV")), linhasCsv = lerCsv(relatorio.bytes);
conferir("relatório em CSV", [linhasCsv.length, linhasCsv[0].length, linhasCsv[1].slice(0, 4).concat(linhasCsv[1].slice(10, 12)), linhasCsv.map((l) => l[3])], [11, 16, ["7", linhasCsv[1][1], linhasCsv[1][2], "CORRIGIDO", linhasCsv[1][10], "8481.80.19"], ["STATUS", "CORRIGIDO", "CORRIGIDO", "CORRIGIDO", "OK", "ERRO", "ERRO", "CORRIGIDO", "CORRIGIDO", "CORRIGIDO", "CORRIGIDO"]]);
conferir("arquivo corrigido", [await lerCelula(corrigida.bytes, 2, 7, 59), await lerCelula(corrigida.bytes, 3, 5, 8), await lerCelula(corrigida.bytes, 2, 11, 59)], ["8481.80.19", "Torneiras para Cozinha", "853952"]);
await preparar("minha ficha.xlsx", await fichaDeExemplo());
await ativo(".soltar").click(); await temTexto("minha ficha.xlsx");
await clicar("Gravar no arquivo original");
const copia = await baixado(() => pg.locator(".dialogo").getByRole("button", { name: "Sim" }).click());
conferir("cópia de segurança", /^minha ficha_backup_\d{8}_\d{6}\.xlsx$/.test(copia.nome), true);
await temTexto("A cópia de segurança está nos downloads");
conferir("gravado no original", await lerCelula(new Uint8Array(await pg.evaluate(() => window.__ler("arquivos", "minha ficha.xlsx"))), 2, 7, 59), "8481.80.19");
await preparar("velha.xlsx", [0xd0, 0xcf, 0x11, 0xe0, 1, 2]); await ativo(".soltar").click();
conferir("arquivo com senha", await temTexto("Não deu para ler o arquivo: o arquivo está no formato antigo"), true);

// ---------- cods livres, com o relógio andando ----------
const livres = (linhas) => criarXlsx([{ nome: "Livres", linhas: [["CODIGO", "PROC", "RESP"], ...linhas.map(([sku, p, r, amarela]) => [amarela ? { v: sku, e: { fundo: "FFFF00" } } : sku, p, r])] }]);
await pg.clock.setFixedTime(new Date(2026, 2, 2, 9));
await ir("cods-livres");
await preparar("livres.xlsx", await livres([["100", "P1", "Ana", true], ["101", "P1", "Ana"], ["102", "P2", "Beto"], ["103", "P3", "Beto"]]));
await ativo(".soltar").click(); await temTexto("livres.xlsx, lida às");
const todos = () => ativo(".contadores b").allTextContents(), cartoes = async () => { const [h, s, , , c, l] = await todos(); return [l, c, s, h]; };   // livres, cadastrados, semana e hoje
conferir("primeira leitura é a partida", await cartoes(), ["3", "1", "0", "0"]);
await preparar("livres.xlsx", await livres([["100", "P1", "Ana", true], ["101", "P1", "Ana", true], ["102", "P2", "Beto"], ["103", "P3", "Beto"]]));
await pg.clock.setFixedTime(new Date(2026, 2, 4, 9)); await pg.keyboard.press("F5"); await pg.waitForFunction(() => document.querySelectorAll(".painel.ativo .contadores b")[1].textContent === "1");
conferir("F5 conta o novo", await cartoes(), ["2", "2", "1", "1"]);
conferir("mês e previsão", [(await todos()).slice(2, 4), await temTexto("1 SKU em 3 dias dá 0,3 por dia. Nesse ritmo, a semana de 7 dias fecha com 2.")], [["1", "2"], true]);
await preparar("livres.xlsx", await livres([["100", "P1", "Ana", true], ["101", "P1", "Ana", true], ["102", "P2", "Beto", true], ["103", "P3", "Beto"]]));
await pg.clock.setFixedTime(new Date(2026, 2, 12, 9)); await clicar("Ler de novo (F5)"); await temTexto("Semana 2, começou em 12/03");
conferir("semana fechada", await cartoes(), ["1", "3", "0", "0"]);
await ativo("input[aria-label='Buscar SKU']").fill("10"); await pg.waitForTimeout(250);
conferir("busca de SKU em CSV", lerCsv((await baixado(() => clicar("Baixar em CSV"))).bytes).map((x) => x.join()), ["SKU,SITUAÇÃO,PROCESSO,RESPONSÁVEL,LINHA", "103,Livre,P3,Beto,5", "102,Cadastrado,P2,Beto,4", "101,Cadastrado,P1,Ana,3", "100,Cadastrado,P1,Ana,2"]);
await ativo("tbody tr.clicavel").first().click(); await pg.locator("dialog[open]").getByRole("button", { name: "Copiar lista" }).click(); await pg.locator(".aviso", { hasText: "2 SKUs copiados" }).waitFor();
conferir("copiar a lista da pessoa", (await pg.evaluate(() => navigator.clipboard.readText())).trim().split(/\r?\n/), ["101\tP1", "100\tP1"]);
await pg.keyboard.press("Escape");
await pg.evaluate(async () => { window.__proximaPasta = await window.__pasta("copia"); }); await clicar("Escolher a pasta da cópia"); await temTexto("Histórico copiado às");
const lerCopia = async () => JSON.parse(Buffer.from(await pg.evaluate(() => window.__ler("copia", "easy_sku_historico.json"))).toString());
conferir("cópia do histórico na pasta", (({ planilha, ciclos: c }) => [planilha, c.ativo.cycle_num, c.arquivo[0].entries.map((e) => e.sku)])(await lerCopia()), ["livres.xlsx", 2, ["101", "102"]]);
await pg.evaluate(() => window.__gravar("copia", "easy_sku_historico.json", [123, 125])); await clicar("Ler de novo (F5)"); await temTexto("livres.xlsx, lida às"); await pg.waitForTimeout(300);
conferir("a cópia acompanha cada leitura", (await lerCopia()).ciclos.ativo.cycle_num, 2);
await clicar("Processos por semana");
conferir("processos da semana", await pg.locator("dialog[open] tbody tr").allTextContents(), ["P1111", "P2111"]);
await pg.keyboard.press("Escape");
const excel = await baixado(() => clicar("Relatório em Excel")), l = await abrirLivro(excel.bytes);
conferir("relatório em Excel", [(await l.ler(l.guias[2], { de: 3, ate: 3, colunas: 6 })).get(3).map((c) => c.texto)], [["Semana 1", "2026-03-02", "2026-03-08 (aprox.)", "102", "Beto", "P2"]]);
conferir("painel em HTML", (await baixado(() => clicar("Painel em HTML"))).nome, "cadastros_20260312_090000.html");
await clicar("Recarregar o exemplo"); await temTexto("codigos_livres_de_exemplo.xlsx, lida às");
conferir("exemplo", (await cartoes()).slice(0, 2), ["160", "940"]);
await ir(""); conferir("abertas recentemente", (await ativo(".recentes a").allTextContents()).slice(0, 3), ["Contar cadastros", "Conferir ficha", "Configurações"]);
await ativo("input[type=search]").fill("zebra"); conferir("busca sem resultado", await temTexto("Nenhuma ferramenta com esse nome"), true);
const achadas = async (t) => { await ativo("input[type=search]").fill(t); return ativo(".ferr:visible b").allTextContents(); };
conferir("busca pelo nome antigo", [await achadas("cods livres"), await achadas("analyzer")], [["Contar cadastros"], ["Conferir ficha"]]);
conferir("busca abre a guia certa", await achadas("curta"), ["Descrições"]); await pg.keyboard.press("Enter"); await pg.waitForFunction(() => location.hash === "#descricao-curta"); await ir("");
await ativo("input[type=search]").fill("");
conferir("exemplo no início", [await temTexto("Nada disto é gravado"), await temTexto("940 SKUs em 9 semanas"), (await ativo(".valor-grande").allTextContents())[1]], [true, true, "96"]);
await ir("cods-livres"); await clicar("Sair do exemplo"); await temTexto("Semana 2, começou em 12/03");
conferir("o exemplo não mexe no histórico", await cartoes(), ["1", "3", "0", "0"]);
await preparar("ruim.xlsx", [1, 2, 3]); await ativo(".soltar").click();
conferir("arquivo errado não troca a planilha", [await temTexto("Não deu para ler ruim.xlsx"), await cartoes()], [true, ["1", "3", "0", "0"]]);
await preparar("outra.xlsx", await livres([["900", "", "", true]])); await ativo(".soltar").click();
await pg.locator(".dialogo").getByRole("button", { name: "Não" }).click(); await temTexto("outra.xlsx, lida às");
conferir("outra planilha", await cartoes(), ["0", "1", "0", "0"]);

// ---------- relatórios de erro ----------
await ir("relatorios-de-erro");
await pg.evaluate(async () => { window.__proximaPasta = await window.__pasta("relatorios"); });
await temTexto("relatório de exemplo"); await clicar("Escolher pasta"); await temTexto("Os relatórios são gravados na pasta relatorios");
conferir("o exemplo não vai para a pasta", [await ativo(".lista-titulos li").count(), await ativo("input[placeholder^='Fornecedor']").inputValue()], [0, ""]);
const problema = async (t, d) => { await ativo("input[placeholder^='Foto']").fill(t); await ativo("textarea").fill(d); await clicar("Adicionar problema"); };
await ativo("input[placeholder^='Fornecedor']").fill("Casa: 1/2"); await pg.waitForTimeout(400);
await pg.evaluate(async () => { const c = document.createElement("canvas"); c.width = 40; c.height = 20; const b = await new Promise((ok) => c.toBlob(ok)), dt = new DataTransfer(); dt.items.add(new File([b], "print.png", { type: "image/png" })); document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); });
await temTexto("Imagem pronta");
await problema("foto trocada", "a foto é de outro produto"); await temTexto("Problema 1 gravado em Casa 1 2.docx");
await problema("ncm", "falta um dígito"); await temTexto("Problema 2 gravado");
const doc = new Uint8Array(await pg.evaluate(() => window.__ler("relatorios", "Casa 1 2.docx")));
conferir("word na pasta", await lerProblemas(doc), ["FOTO TROCADA", "NCM"]);
await clicar("Começar outro"); await ativo("input[placeholder^='Fornecedor']").fill("casa 1 2"); await pg.waitForTimeout(400);
await clicar("Começar outro"); await ativo("input[placeholder^='Fornecedor']").fill("Casa 1 2");
conferir("continua o existente", await temTexto("Este relatório já existe na pasta, com 2 problemas"), true);
await clicar("Adicionar problema"); conferir("sem título não grava", await temTexto("Escreva o título do problema"), true);

// ---------- relatório sem pasta: nada pode sumir ----------
const semPasta = await site.ctx.newPage(); await semPasta.goto(base + "programas/easy-sku/programa.html#relatorios-de-erro");
const outra = semPasta.locator(".painel.ativo"), nomeDela = outra.locator("input[placeholder^='Fornecedor']"), titulos = () => outra.locator(".lista-titulos li").allTextContents();
const espera = async (t) => { try { await outra.getByText(t).first().waitFor({ timeout: 4000 }); return true; } catch { return false; } };
const tocar = (t) => outra.getByRole("button", { name: t, exact: true }).click();
const somar = async (t) => { await outra.locator("input[placeholder^='Foto']").fill(t); await outra.locator("textarea").fill("texto"); await tocar("Adicionar problema"); await outra.locator(".lista-titulos li", { hasText: t.toUpperCase() }).waitFor(); };
await semPasta.evaluate(async () => {
  for (const T of [FileSystemFileHandle, FileSystemDirectoryHandle]) { T.prototype.queryPermission = async () => "granted"; T.prototype.requestPermission = async () => "granted"; }
  const raizDela = await navigator.storage.getDirectory(), p = await raizDela.getDirectoryHandle("depois", { create: true }), w = await (await p.getFileHandle("Ocupado.docx", { create: true })).createWritable(); await w.write("não mexer"); await w.close();
  window.showDirectoryPicker = async () => p;
});
await semPasta.evaluate(async () => { const { apagar } = await import("./js/nucleo/guardado.js"); await apagar("relatorios.pasta"); });
await semPasta.reload(); await outra.locator(".ferramenta").waitFor();
await semPasta.evaluate(async () => { for (const T of [FileSystemFileHandle, FileSystemDirectoryHandle]) { T.prototype.queryPermission = async () => "granted"; T.prototype.requestPermission = async () => "granted"; } const p = await (await navigator.storage.getDirectory()).getDirectoryHandle("depois"); window.showDirectoryPicker = async () => p; });
await espera("relatório de exemplo"); await tocar("Começar outro"); await nomeDela.fill("Loja A"); await somar("um"); await somar("dois");
await nomeDela.fill("Loja B"); await semPasta.waitForTimeout(500);
conferir("trocar o nome não apaga", [await titulos(), await espera("vai se chamar Loja B.docx")], [["UM", "DOIS"], true]);
const pega = async () => { const [d] = await Promise.all([semPasta.waitForEvent("download"), tocar("Baixar documento")]); return { nome: d.suggestedFilename(), bytes: new Uint8Array(await readFile(await d.path())) }; };
const lojaB = await pega(), textoB = await abrirZip(lojaB.bytes).texto("word/document.xml");
conferir("documento com o nome novo", [lojaB.nome, await lerProblemas(lojaB.bytes), textoB.includes("LOJA B"), textoB.includes("LOJA A")], ["Loja B.docx", ["UM", "DOIS"], true, false]);
await somar("três"); await tocar("Começar outro"); await semPasta.locator(".dialogo").getByRole("button", { name: "Não" }).click();
conferir("começar outro pergunta", await titulos(), ["UM", "DOIS", "TRÊS"]);
await nomeDela.fill("Ocupado"); await semPasta.waitForTimeout(400); await tocar("Escolher pasta");
conferir("não passa por cima do arquivo da pasta", [await espera("já existe Ocupado.docx na pasta"), await titulos(), await semPasta.evaluate(async () => (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle("depois")).getFileHandle("Ocupado.docx")).getFile()).text())], [true, ["UM", "DOIS", "TRÊS"], "não mexer"]);
await nomeDela.fill("Loja C"); await semPasta.waitForTimeout(400); await tocar("Gravar na pasta"); await espera("Loja C.docx gravado na pasta, com 3 problemas"); await somar("quatro");
const naPasta = new Uint8Array(await semPasta.evaluate(async () => [...new Uint8Array(await (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle("depois")).getFileHandle("Loja C.docx")).getFile()).arrayBuffer())]));
conferir("tudo na pasta escolhida depois", await lerProblemas(naPasta), ["UM", "DOIS", "TRÊS", "QUATRO"]);
await tocar("Começar outro"); conferir("depois de gravado não pergunta", [await titulos(), await semPasta.locator(".dialogo").count()], [[], 0]);
await nomeDela.fill("loja nova"); await somar("cinco"); conferir("com pasta grava direto", await espera("Problema 1 gravado em loja nova.docx"), true);
await semPasta.close();

// ---------- localizador ----------
await ir("process-localizator"); conferir("começa na pasta de exemplo", await temTexto("2 planilhas encontradas"), true);
await pg.evaluate(async () => { const p = await window.__pasta("processos"), s = await p.getDirectoryHandle("2026", { create: true }); for (const [d, n] of [[p, "48210_A.xlsx"], [s, "48210_B.XLSM"], [s, "~$48210_B.xlsx"], [s, "48210.pdf"], [s, "9.csv"]]) { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write("x"); await w.close(); } window.__proximaPasta = p; });
await clicar("Escolher pasta"); await ativo("input[type=search]").fill("48210"); await pg.keyboard.press("Enter"); await temTexto("2 planilhas encontradas em 3 vistas");
conferir("localizador", (await ativo("tbody tr td:nth-child(2)").allTextContents()).sort(), ["processos", "processos/2026"]);

// ---------- macros ----------
await ir("banco-de-macros"); await temTexto("3 macros de exemplo"); await clicar("Recarregar o exemplo"); conferir("recarregar não repete", await temTexto("3 já estavam guardadas"), true);
conferir("macros", await ativo("tbody tr").count(), 3);
await ativo("input[type=search]").fill("FreezePanes"); conferir("busca no código", await ativo("tbody tr").count(), 1);
await ativo("tbody button:text-is('Copiar')").click(); await pg.locator(".aviso", { hasText: "Macro copiada" }).waitFor();
conferir("copiar macro", (await pg.evaluate(() => navigator.clipboard.readText())).startsWith("Sub CongelarCabecalho()"), true);
await ativo("tbody button:text-is('Remover')").click(); await pg.locator(".dialogo").getByRole("button", { name: "Sim" }).click(); await ativo("input[type=search]").fill("");
conferir("remover macro", await ativo("tbody tr").count(), 2);

// ---------- backup: exportar, apagar e importar ----------
await ir("configuracoes"); const backup = await baixado(() => clicar("Exportar backup"));
await clicar("Apagar tudo"); await Promise.all([pg.waitForEvent("load"), pg.locator(".dialogo").getByRole("button", { name: "Sim" }).click()]);
await ir("banco-de-macros"); conferir("apagou", await temTexto("3 macros de exemplo"), true);
await pg.evaluate(async (b) => { const h = await (await navigator.storage.getDirectory()).getFileHandle("b.json", { create: true }), w = await h.createWritable(); await w.write(new Uint8Array(b)); await w.close(); window.showOpenFilePicker = async () => [h]; }, [...backup.bytes]);
await ir("configuracoes"); await clicar("Importar backup"); await pg.locator(".dialogo").getByRole("button", { name: "Sim" }).click(); await temTexto("Pronto:");
await ir("banco-de-macros"); conferir("macros de volta, somadas às que já estavam", await ativo("tbody tr").count(), 3);
await ir(""); conferir("histórico de volta", await temTexto("2 SKUs em 2 semanas"), true);

// ---------- todas as telas: claro, escuro e celular, sem estouro na largura ----------
for (const [largura, tema] of [[1440, "claro"], [390, "escuro"]]) {
  await pg.setViewportSize({ width: largura, height: 844 });
  for (const id of ["", ...FERRAMENTAS.map((f) => f.id)]) {
    await pg.evaluate((t) => { document.documentElement.dataset.tema = t; }, tema); await ir(id + (id && id !== "configuracoes" ? "/exemplo" : "")); await pg.waitForTimeout(250);
    conferir(`largura ${largura} em ${id || "início"}`, await pg.evaluate(() => { const a = document.querySelector("#area"); return a.scrollWidth - a.clientWidth; }), 0);
  }
}

conferir("sem erros no console", erros, []);
await site.fechar();
for (const f of falhas) console.log("ERRO", f);
console.log(`${certos} conferências certas, ${falhas.length} com erro`);
process.exitCode = falhas.length ? 1 : 0;
