// O site dentro da página de outro endereço, como na prévia do Claude: ali ele não grava em pastas e quem salva os arquivos é o visualizador.
// Confere o que sai nos arquivos e, com o download aceito, recusado e indisponível, se a tela só diz que baixou quando baixou.
//   node testes/navegador/previa.mjs
import http from "node:http";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { abrirSite, comExemplo } from "./comum.mjs";
import { abrirZip } from "../../programas/easy-sku/js/nucleo/zip.js";
import { abrirLivro } from "../../programas/easy-sku/js/nucleo/livro.js";
import { lerCsv } from "../../programas/easy-sku/js/nucleo/csv.js";
import { lerProblemas } from "../../programas/easy-sku/js/nucleo/docx.js";

let certos = 0, erros = 0;
const ok = (nome, valor, extra = "") => { if (valor) certos++; else { erros++; console.log("ERRO:", nome, extra); } };
const pasta = await mkdtemp(join(tmpdir(), "previa-")), fotos = new URL("../../programas/westsup/midia/exemplos/", import.meta.url).pathname;

const s = await abrirSite(), { ctx } = s;
const fora = http.createServer((q, r) => { r.writeHead(200, { "content-type": "text/html" }); r.end(`<style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><iframe allow="clipboard-read *; clipboard-write *" src="${s.base}"></iframe>`); });
await new Promise((feito) => fora.listen(0, "127.0.0.1", feito));

/** Abre a prévia. modo: "aceita", "recusa" ou "indisponivel". */
async function abrir(modo) {
  const pg = await ctx.newPage(), falhas = [];
  pg.on("pageerror", (e) => falhas.push(String(e)));
  await pg.addInitScript((m) => {
    if (/programas\//.test(location.pathname)) return;
    window.__salvos = [];
    const save = async ({ filename, data }) => {
      if (m === "recusa") throw Object.assign(new Error("a pessoa recusou"), { code: "declined" });
      if (/\.xlsm$/.test(filename)) throw Object.assign(new Error("tipo não aceito"), { code: "rejected_extension" });
      const dados = await new Promise((feito) => { const l = new FileReader(); l.onload = () => feito(l.result); l.readAsDataURL(new Blob([data])); });
      window.__salvos.push({ nome: filename, dados });
    };
    window.claude = { use: async () => (m === "indisponivel" ? null : { save }) };
  }, modo);
  await pg.goto(`http://127.0.0.1:${fora.address().port}/`);
  const quadro = (parte) => pg.frames().find((f) => f.url().includes(parte)), site = quadro(s.base);
  const ir = async (programa, id) => {
    await site.evaluate((h) => { location.hash = h; }, `programa-${programa}-${id}`);
    await site.waitForFunction((n) => [...document.querySelectorAll("iframe")].some((q) => q.src.includes(n) && q.offsetParent), programa);
    for (let i = 0; i < 100 && !quadro(`programas/${programa}/`); i++) await pg.waitForTimeout(50);
    return quadro(`programas/${programa}/`);
  };
  const salvo = async (n = 0) => { await site.waitForFunction((k) => window.__salvos.length > k, n, { timeout: 15000 }).catch(() => {}); const a = await site.evaluate((k) => window.__salvos[k], n); return a && { nome: a.nome, bytes: new Uint8Array(Buffer.from(a.dados.split(",")[1], "base64")) }; };
  const escolher = async (acao, caminho) => { const [seletor] = await Promise.all([pg.waitForEvent("filechooser"), acao()]); await seletor.setFiles(caminho); };
  return { pg, site, ir, salvo, escolher, falhas, limpar: () => site.evaluate(() => { window.__salvos.length = 0; }), recado: () => site.locator(".recado").textContent({ timeout: 2500 }).catch(() => "") };
}
const origem = join(pasta, "separar"); await mkdir(origem);
for (const n of ["CAD-1187_1.jpg", "CAD-1187_2.jpg", "CAD-1193_1.jpg", "CAD-1193_2.jpg"]) await writeFile(join(origem, n), await readFile(fotos + n));
const puladas = join(pasta, "puladas"); await mkdir(puladas);   // vistas com números pulados, para o Renomeando ter o que fazer
for (const [de, para] of [["CAD-1187_1.jpg", "CAD-1187_2.jpg"], ["CAD-1187_2.jpg", "CAD-1187_5.jpg"]]) await writeFile(join(puladas, para), await readFile(fotos + de));
const nomes = (a) => abrirZip(a.bytes).nomes.sort();
/** Espera o exemplo do WESTSUP entrar na ferramenta e devolve o painel dela. */
const painel = async (f) => { await comExemplo(f); return f.locator(".painel.ativo"); };
const sim = async (f) => { await f.locator(".dialogo").getByRole("button", { name: "Sim" }).click(); };
/** Baixa o ZIP de fotos do exemplo e desmonta em uma pasta. */
async function fotosDoExemplo(p, f, id) {
  await painel(f); await f.locator(".painel.ativo .exemplo-pronto").click(); await f.locator(".aqui.pronto").waitFor(); await p.limpar(); await f.getByLabel("Baixar: Fotos de exemplo").click();
  const zip = await p.salvo(), livro = zip && abrirZip(zip.bytes); ok(`${id}: baixa as fotos de exemplo`, zip?.nome === "fotos_de_exemplo.zip");
  for (const n of livro.nomes) { const onde = join(pasta, id, n); await mkdir(dirname(onde), { recursive: true }); await writeFile(onde, await livro.dados(n)); }
  await p.limpar(); await f.locator(".ex-fechar").click();
  return { onde: join(pasta, id), nomes: livro.nomes };
}
const entradaDo = (f) => f.evaluate(async () => (await import("./js/exemplos/dados.js")).EXEMPLOS.subir({ seg: 1 }).planilhas.entrada.abas[0].linhas.slice(1).map((l) => l.map((c) => c?.v ?? c)));

// ---------- com o download aceito, os arquivos saem certos ----------
if (!process.env.SO_TELAS)
{
  const p = await abrir("aceita"), aqui = p.pg;
  // Renomear para Subir, com as fotos do ZIP de exemplo em uma pasta do computador
  let f = await p.ir("westsup", "subir");
  ok("a prévia não grava em pastas", await f.evaluate(async () => !(await import("./js/nucleo/arquivos.js")).podeGravarEmPasta));
  const subir = await fotosDoExemplo(p, f, "subir"), pares = await entradaDo(f);
  let t = await painel(f);
  await p.escolher(() => t.getByRole("button", { name: "Selecionar…" }).first().click(), join(subir.onde, "fotos"));
  await t.locator("textarea").nth(0).fill(pares.map((l) => l[0]).join("\n")); await t.locator("textarea").nth(1).fill(pares.map((l) => l[1]).join("\n"));
  await t.getByText("foto(s) para renomear").waitFor(); await t.getByRole("button", { name: "Renomear fotos" }).click(); await sim(f);
  let z = await p.salvo(); const ids = new Set(pares.map((l) => String(l[1])));
  ok("Renomear para Subir: ZIP com todas as fotos já com o ID", z && nomes(z).length === subir.nomes.length && nomes(z).every((n) => ids.has(n.replace(/_\d\d\.jpg$/, ""))), z && `${nomes(z).length} de ${subir.nomes.length}`);
  ok("Renomear para Subir: a tela diz que baixou", await t.getByText(/✓ ZIP com \d+ foto/).waitFor({ timeout: 4000 }).then(() => true, () => false));
  ok("Renomear para Subir: nada fala do navegador", !/Este navegador/.test(await t.textContent()));

  // Separando vistas
  f = await p.ir("westsup", "fotos"); t = await painel(f);
  await t.getByRole("button", { name: "Separando vistas" }).first().click();
  const tela = f.locator(".painel.ativo");
  const visivel = (n) => tela.getByRole("button", { name: n, exact: true }).locator("visible=true").first();
  await p.limpar(); await p.escolher(() => visivel("Selecionar…").click(), origem); await visivel("Carregar fotos").click();
  await tela.getByText("2 referência(s)").first().waitFor();
  await tela.getByLabel("Nome da pasta do Destino A no ZIP").fill("Principal"); await tela.getByLabel("Nome da pasta do Destino A no ZIP").blur();
  await visivel("Enviar p/ Principal").click(); await visivel("Restantes → B").click();
  await visivel("Enviar fotos").click(); await sim(f); z = await p.salvo();
  ok("Separando vistas: ZIP com uma pasta para cada destino", z && nomes(z).join() === "Destino B/CAD-1187_2.jpg,Destino B/CAD-1193_1.jpg,Destino B/CAD-1193_2.jpg,Principal/CAD-1187_1.jpg", z && nomes(z).join());
  ok("Separando vistas: não oferece mover", await tela.getByText("Mover as fotos").count() === 0);

  // as fotos de exemplo de cada ferramenta que usa fotos
  for (const [id, quantas] of [["renomear", 92], ["extrair", 92], ["final", 92], ["engordar", 12]]) { f = await p.ir("westsup", id); const r = await fotosDoExemplo(p, f, id); ok(`${id}: fotos no ZIP`, r.nomes.length === quantas, r.nomes.length); }

  // Easy SKU: Achar processo
  f = await p.ir("easy-sku", "process-localizator"); t = f.locator(".painel.ativo");
  await t.locator("tbody tr").nth(1).waitFor();
  for (const [termo, quantos] of [["48", 6], ["precos", 1]]) {
    await t.locator("input[type=search]").fill(termo); await t.getByRole("button", { name: "Buscar" }).click(); await t.getByText(`${quantos} planilha`).waitFor();
    for (let i = 0; i < quantos; i++) {
      await p.limpar(); await t.locator("tbody tr").nth(i).getByRole("button", { name: "Baixar cópia" }).click(); const a = await p.salvo();
      if (a.nome.endsWith(".csv")) ok(`${a.nome} abre`, lerCsv(a.bytes).length > 2);
      else { const l = await abrirLivro(a.bytes).catch((e) => e); ok(`${a.nome} abre`, l.guias?.length && !(l instanceof Error), String(l)); if (process.env.GUARDAR) await writeFile(join(process.env.GUARDAR, a.nome), a.bytes); }
    }
  }
  // Relatório de erros: o exemplo já vem pronto
  f = await p.ir("easy-sku", "relatorios-de-erro"); t = f.locator(".painel.ativo"); await t.locator(".folha-word img").waitFor();
  ok("relatório: três problemas na lista", await t.locator(".lista-titulos li").count() === 3);
  await p.limpar(); await t.getByRole("button", { name: "Baixar documento" }).click(); const doc = await p.salvo();
  ok("relatório: documento com os três problemas", (await lerProblemas(doc.bytes)).join() === (await t.locator(".lista-titulos li").allTextContents()).join()); if (process.env.GUARDAR) await writeFile(join(process.env.GUARDAR, doc.nome), doc.bytes);
  await t.getByRole("button", { name: "Recarregar o exemplo" }).click(); await aqui.waitForTimeout(500); ok("relatório: repetir o exemplo não pergunta nada", await f.locator(".dialogo").count() === 0);
  ok("aceito: sem erro na página", !p.falhas.length, p.falhas.join(" | ")); await aqui.close();
}

// ---------- nos três casos, a tela conta o que aconteceu ----------
const SUCESSO = /✓|baixad[oa]\.|salvo|corrigidas? em|no ZIP/i;
for (const modo of process.env.SO_TELAS?.split(",") || ["aceita", "recusa", "indisponivel"]) {
  const p = await abrir(modo), bom = modo === "aceita";
  /** Clica e confere o recado que aparece: deu certo só quando o arquivo foi baixado. */
  const testar = async (nome, f, alvo, clicar, calada = false) => {
    await p.limpar(); await p.site.evaluate(() => document.querySelector(".recado")?.remove()); await f.evaluate(() => document.querySelectorAll(".aviso").forEach((a) => a.remove()));
    await clicar();
    if (bom) ok(`${modo}, ${nome}: baixou`, !!await p.salvo()); else ok(`${modo}, ${nome}: a página avisa`, /não/i.test(await p.recado()));
    await p.pg.waitForTimeout(350);
    const texto = `${alvo ? await alvo().textContent({ timeout: 2500 }).catch(() => "") : ""} ${(await f.locator(".aviso").allTextContents()).join(" ")}`;
    ok(`${modo}, ${nome}: a tela diz a verdade`, bom ? calada || SUCESSO.test(texto) : !SUCESSO.test(texto.replace(/não foi baixad[oa]\.|O ZIP/gi, "")), texto);
  };
  let f = await p.ir("easy-sku", "relatorios-de-erro"), t = f.locator(".painel.ativo"); await t.locator(".folha-word img").waitFor();
  await testar("relatório de erros", f, () => t.locator(".situacao").nth(1), () => t.getByRole("button", { name: "Baixar documento" }).click());
  f = await p.ir("easy-sku", "planilha-analyzer"); t = f.locator(".painel.ativo"); await t.getByRole("button", { name: "Baixar planilha corrigida" }).waitFor();
  await testar("Analyzer", f, () => t.locator(".situacao").first(), () => t.getByRole("button", { name: "Baixar planilha corrigida" }).click());
  await testar("ficha: relatório em CSV não promete nada", f, null, () => t.getByRole("button", { name: "Baixar relatório em CSV" }).click(), true);
  f = await p.ir("easy-sku", "cods-livres"); t = f.locator(".painel.ativo"); await t.getByRole("button", { name: "Excel simples" }).waitFor();
  await testar("SKUs livres, Excel", f, null, () => t.getByRole("button", { name: "Excel simples" }).click());
  await testar("SKUs livres, painel", f, null, () => t.getByRole("button", { name: "Painel em HTML" }).click());
  await f.evaluate(() => { location.hash = "configuracoes"; }); t = f.locator(".painel.ativo"); await t.getByRole("button", { name: "Exportar backup" }).waitFor();
  await testar("backup", f, () => t.locator(".situacao", { hasText: /backup/i }), () => t.getByRole("button", { name: "Exportar backup" }).click());

  // WESTSUP, com quatro fotos de uma pasta do computador
  f = await p.ir("westsup", "extrair"); const te = await painel(f), pastaBt = (x) => x.getByRole("button", { name: "Selecionar…" }).locator("visible=true").first();
  await p.escolher(() => te.getByRole("button", { name: "Selecionar…" }).first().click(), origem); await te.locator("textarea").first().fill("CAD-1187\nCAD-1193");
  await te.getByText("CAD-1187_1.jpg").first().waitFor().catch(() => {});
  await testar("Extrair", f, () => te.locator(".barra"), () => te.getByRole("button", { name: "⤓ Baixar ZIP" }).click());
  f = await p.ir("westsup", "subir"); t = await painel(f);
  await p.escolher(() => t.getByRole("button", { name: "Selecionar…" }).first().click(), origem); await t.locator("textarea").nth(0).fill("CAD-1187"); await t.locator("textarea").nth(1).fill("540021"); await t.getByText("2 foto(s) para renomear").waitFor();
  await testar("Renomear para Subir", f, () => t.locator(".barra"), async () => { await t.getByRole("button", { name: "Renomear fotos" }).click(); await sim(f); });
  f = await p.ir("westsup", "renomear"); t = await painel(f);
  await p.escolher(() => t.getByRole("button", { name: "Selecionar pasta…" }).first().click(), origem); await t.locator("textarea").nth(0).fill("CAD-1187"); await t.locator("textarea").nth(1).fill("cadeira"); 
  await testar("Renomear imagens", f, () => t.locator(".barra"), async () => { await t.getByRole("button", { name: "Renomear imagens" }).click(); await sim(f); });
  let nasVistas = false; const jaVistas = new Set();
  const subaba = async (n) => { if (!nasVistas) { nasVistas = true; f = await p.ir("westsup", "fotos"); t = await painel(f); } await t.locator(".subabas").first().locator(".subaba").nth(n).click(); if (!jaVistas.has(n)) await comExemplo(f); jaVistas.add(n); };
  const bt = (n) => t.getByRole("button", { name: n }).locator("visible=true").first();
  if (bom) ok("Renomear imagens: o relatório fala do ZIP", /baixada\(s\) num ZIP/.test(await t.locator("textarea").nth(2).inputValue()));
  f = await p.ir("westsup", "final"); t = await painel(f); await p.escolher(() => pastaBt(t).click(), origem); await t.locator("input[aria-label='Termina com']").fill("_1"); await t.getByText("CAD-1187_1.jpg").first().waitFor();
  await testar("Separar por final", f, () => t.getByText(/^(✓ ZIP|O ZIP não)/).first(), async () => { await t.getByRole("button", { name: "Baixar ZIP" }).click(); await sim(f); });
  f = await p.ir("westsup", "engordar"); t = await painel(f);
  await p.escolher(() => t.getByRole("button", { name: "Adicionar imagens…" }).click(), [join(origem, "CAD-1187_1.jpg")]); await t.getByText("CAD-1187_1.jpg").first().waitFor();
  await testar("Engordando", f, () => t.locator(".barra"), async () => { await t.getByRole("button", { name: "Engordar imagens" }).click(); await sim(f); await t.getByText(/^(✓ ZIP baixado|O ZIP não foi)/).first().waitFor({ timeout: 20000 }).catch(() => {}); });
  await subaba(1); await p.escolher(() => pastaBt(t).click(), origem); await t.locator("textarea").locator("visible=true").first().fill("CAD-1187\nCAD-1193"); await bt("Carregar vitrine").click(); await p.pg.waitForTimeout(1200);
  await testar("Vitrine, Excel", f, null, () => bt("Exportar Excel com fotos").click());
  await subaba(2); await p.escolher(() => pastaBt(t).click(), origem); await bt("Carregar fotos").click(); await t.getByText("CAD-1187_1.jpg").locator("visible=true").last().waitFor();
  await testar("Renomeando vistas, relatório", f, null, () => bt("Gerar relatório (Excel)").click());
  await subaba(4); await bt("Limpar lista").click(); await p.escolher(() => bt("Adicionar fotos…").click(), [join(origem, "CAD-1187_1.jpg")]); await t.getByText("⚠ Conferir", { exact: true }).waitFor({ timeout: 60000 });
  await testar("Ajustando Stills", f, () => t.getByText(/^(✓ ZIP baixado|O ZIP não foi)/).first(), async () => { await bt("Gerar fotos prontas").click(); await sim(f); await sim(f); await t.getByText(/^(✓ ZIP baixado|O ZIP não foi)/).first().waitFor({ timeout: 30000 }).catch(() => {}); });
  await subaba(2); await p.escolher(() => pastaBt(t).click(), puladas); await bt("Carregar fotos").click(); await t.getByText("CAD-1187_5.jpg").locator("visible=true").last().waitFor();
  await testar("Renomeando vistas, ZIP", f, bom ? null : () => t.getByText(/^O ZIP não foi/).first(), async () => { await bt("Renomear fotos").click(); await sim(f); });
  await subaba(3); await p.escolher(() => pastaBt(t).click(), origem); await bt("Carregar fotos").click(); await t.getByText("2 referência(s)").locator("visible=true").first().waitFor(); await bt("Restantes → A").click();
  await testar("Separando vistas, ZIP", f, bom ? null : () => t.getByText(/^O ZIP não foi/).first(), async () => { await bt("Enviar fotos").click(); await sim(f); });
  await subaba(0); await p.escolher(() => bt("Selecionar pasta…").click(), origem); await t.locator("textarea").locator("visible=true").nth(0).fill("CAD-1187\nCAD-1193"); await t.locator("textarea").locator("visible=true").nth(1).fill("Vermelho\nPreto");
  await bt("Conferir cores").click(); await t.locator("tbody tr", { hasText: "CAD-1193" }).locator("visible=true").first().waitFor(); await p.pg.waitForTimeout(1500);
  await testar("Conferência automática, Excel", f, null, () => bt("Exportar Excel com fotos").click());
  f = await p.ir("westsup", "descricoes"); t = await painel(f); await t.locator(".subaba").nth(1).click(); await bt("Baixar Excel pronto").waitFor();
  await testar("Descrições, Excel anexado", f, null, () => bt("Baixar Excel pronto").click());
  f = await p.ir("westsup", "contas"); t = f.locator(".painel.ativo");
  await t.getByLabel("Código da ficha:").fill(`FIC-${modo}`); await t.getByLabel("Categoria:").fill("Sofás"); await t.getByLabel("SKUs cadastrados:").fill("12"); await bt("＋  Adicionar").click();
  await testar("Contabilizador, Excel", f, null, () => bt("Exportar Excel").click());
  await testar("Contabilizador, dados em JSON", f, null, () => bt("Exportar dados (.json)").click(), true);
  if (bom) ok("Contabilizador: os dois arquivos JSON saem", (await p.salvo(1))?.nome === "diario_de_bordo.json");
  ok(`${modo}: sem erro na página`, !p.falhas.length, p.falhas.join(" | "));
  await p.pg.close();
}

await s.fechar(); fora.close(); await rm(pasta, { recursive: true, force: true });
console.log(`${certos} certos, ${erros} erros`);
process.exit(erros ? 1 : 0);
