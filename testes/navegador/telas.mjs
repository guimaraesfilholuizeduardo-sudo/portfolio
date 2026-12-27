// Testes do portfólio no navegador: cada demonstração passa do começo ao fim, cada botão responde e a página cabe em toda largura.
//   node testes/navegador/telas.mjs
import { abrirSite, comExemplo } from "./comum.mjs";
import { motores, passosDe } from "../../js/demo/passos.js";
import { PRODUTOS, TIPOS, LIMITES } from "../../js/demo/exemplos_descricao.js";
import { CINQUENTA } from "../../programas/easy-sku/js/exemplos/cinquenta.js";

let certos = 0, erros = 0;
const ok = (nome, valor, extra = "") => { if (valor) certos++; else { erros++; console.log("ERRO:", nome, extra); } };
const DEMOS = { painel: 7, descricao: 6, fotos: 6 };

// ---------- as etapas são as da regra do programa ----------
for (const [, texto] of PRODUTOS) for (const [tipo] of TIPOS) {
  const p = passosDe(texto, tipo), fim = p.passos.at(-1).texto;
  ok(`${tipo}: a última etapa é o resultado da regra`, fim === motores[tipo].linha(texto).texto, fim);
  ok(`${tipo}: cabe no limite`, !LIMITES[tipo] || [...fim].length <= LIMITES[tipo], fim);
  ok(`${tipo}: toda etapa muda alguma coisa`, p.passos.every((x, i) => !i || x.texto !== p.passos[i - 1].texto));
}
ok("são 50 descrições na planilha", CINQUENTA.length === 50);
ok("as 50 cabem em 70 letras e têm marca", CINQUENTA.every((t) => { const r = motores.longa.linha(t); return r.marca && [...r.texto].length <= 70; }));

// ---------- a página em cada largura ----------
for (const largura of [320, 390, 768, 1024, 1240, 1440, 1920]) {
  const s = await abrirSite({ largura, altura: 900 });
  await s.pg.waitForSelector("[data-demo=fotos] .tocador", { state: "attached" });
  for (const vista of ["inicio", "easy-sku", "westsup"]) {
    await s.pg.evaluate((v) => { location.hash = v; }, vista); await s.pg.waitForTimeout(700);
    const r = await s.pg.evaluate(() => ({ larga: document.documentElement.scrollWidth, tela: innerWidth, sobra: [...document.querySelectorAll(".barra-site *, .apresenta *, .cartao > *, .entrada *, .tocador *, .outras *, .pecas *")].filter((e) => e.offsetParent && !e.closest(".letras, .janela, .quadro-foto") && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className).slice(0, 4) }));
    ok(`${largura}px, ${vista}: sem rolagem para o lado`, r.larga <= r.tela && !r.sobra.length, JSON.stringify(r));
    if (vista === "inicio") { const c = await s.pg.$$eval(".cartao", (l) => l.map((x) => { const q = x.getBoundingClientRect(); return [q.left, q.top, q.width, q.height].map(Math.round); })); ok(`${largura}px: quadradinhos do mesmo tamanho`, c[0][2] === c[1][2] && c[0][3] === c[1][3], JSON.stringify(c)); ok(`${largura}px: ${largura > 960 ? "lado a lado e na primeira tela" : "um embaixo do outro no celular"}`, largura > 960 ? c[0][1] === c[1][1] && c[0][1] < 420 : largura > 900 || c[1][1] > c[0][1], JSON.stringify(c)); }
  }
  ok(`${largura}px sem erro`, !s.erros.length, s.erros.join(" | "));
  await s.fechar();
}

// ---------- os móveis do WESTSUP se mexem; para quem pede menos movimento fica só a foto ----------
{
  const s = await abrirSite({ altura: 640 }), cartao = s.pg.locator(".cartao.westsup");
  const desenho = () => s.pg.evaluate(() => new Promise((ok) => requestAnimationFrame(() => ok(document.querySelector(".moveis-3d").toDataURL()))));
  await s.pg.locator(".moveis-3d.pronto").waitFor({ timeout: 40000 });
  const antes = await desenho(); await s.pg.waitForTimeout(300);
  ok("os móveis se mexem", await desenho() !== antes);
  await cartao.click(); await s.pg.waitForTimeout(1500);
  const quadros = await s.pg.evaluate(async () => { let n = 0; const pedir = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { n++; return pedir(f); }; await new Promise((ok) => setTimeout(ok, 500)); window.requestAnimationFrame = pedir; return n; });
  ok("e param quando a página inicial some", quadros < 3, `${quadros} quadros`);
  ok("móveis sem erro", !s.erros.length, s.erros.join(" | ")); await s.fechar();
  const c = await abrirSite({ reducedMotion: "reduce" }); await c.pg.waitForTimeout(2500);
  ok("com menos movimento fica a foto", await c.pg.locator(".moveis-3d").count() === 0 && await c.pg.locator("img.moveis").isVisible()); await c.fechar();
}

const s = await abrirSite(), { pg } = s, no = (d) => pg.locator(`[data-demo="${d}"]`), ver = async (d) => { await no(d).evaluate((e) => { location.hash = e.closest(".vista").querySelector(".entrada").id; }); await no(d).waitFor(); await pg.waitForTimeout(700); await no(d).evaluate((e) => e.scrollIntoView({ behavior: "instant", block: "center" })); };
// ---------- a página do portfólio não pede nada: os campos ficam dentro dos programas ----------
ok("nada para preencher ou enviar", await pg.locator("input, textarea, select, form, [contenteditable]").count() === 0);
ok("nenhum link para fora nem para baixar", (await pg.$$eval("a", (l) => l.map((a) => a.getAttribute("href")))).every((h) => /^#[a-z-]+$/.test(h)));
ok("todo link da página leva a uma parte que existe", await pg.$$eval("a", (l) => l.every((a) => a.hash.startsWith("#programa-") || document.querySelector(a.getAttribute("href")))));

// ---------- entrar em um portfólio, voltar e ir para o outro ----------
const aberta = () => pg.$$eval(".vista", (l) => l.filter((v) => !v.hidden).map((v) => v.id).join());
const chega = (id) => pg.waitForFunction((x) => !document.getElementById(x).hidden && scrollY === 0, id, { timeout: 8000 }).then(() => pg.waitForTimeout(700)).then(() => true, () => false);
ok("abre na página com os quadradinhos", await aberta() === "inicio");
for (const nome of ["easy-sku", "westsup"]) {
  await pg.locator(`.cartao.${nome}`).click();
  ok(`o quadradinho abre ${nome}`, await chega(`vista-${nome}`) && await aberta() === `vista-${nome}`);
  ok(`${nome}: o foco vai para o título`, await pg.evaluate((n) => document.activeElement === document.querySelector(`#vista-${n} h1`), nome));
  ok(`${nome} aparece marcado na barra`, await pg.locator(".barra-site [aria-current]").getAttribute("href") === `#${nome}`);
  await pg.locator(".voltar").click(); ok(`de ${nome} volta para os quadradinhos`, await chega("inicio") && await aberta() === "inicio");
}
await pg.goBack(); ok("o botão voltar do navegador funciona", await chega("vista-westsup"));
await pg.locator("#vista-westsup .outro").click(); ok("vai de um portfólio para o outro", await chega("vista-easy-sku"));
ok("cada portfólio tem a própria letra", (await pg.evaluate(() => ["#inicio", ".folha.easy-sku", ".folha.westsup"].map((q) => getComputedStyle(document.querySelector(q)).fontFamily.split(",")[0]))).join() === '"Mona Sans","Anek Latin","Host Grotesk"');

// ---------- cada demonstração ----------
for (const [d, etapas] of Object.entries(DEMOS)) {
  await ver(d); await pg.waitForTimeout(400);
  const botao = no(d).locator(".tocar"), agora = () => no(d).locator(".trilha li").evaluateAll((l) => l.findIndex((x) => x.classList.contains("agora")));
  ok(`${d}: tem ${etapas} etapas`, await no(d).locator(".trilha li").count() === etapas);
  ok(`${d}: começa sozinha`, (await botao.textContent()) === "Pausar");
  await botao.click(); const parada = await agora(); await pg.waitForTimeout(600);
  ok(`${d}: pausa`, (await botao.textContent()) === "Assistir" && await agora() === parada);
  for (let i = 0; i < etapas; i++) {
    await no(d).locator(".trilha button").nth(i).click();
    ok(`${d}: etapa ${i + 1} abre`, await agora() === i);
  }
  ok(`${d}: no fim oferece repetir`, (await botao.textContent()) === "Repetir" && await no(d).getByLabel("Próxima etapa").isDisabled());
  await no(d).getByLabel("Etapa anterior").click(); ok(`${d}: volta uma etapa`, await agora() === etapas - 2);
  await no(d).getByLabel("Próxima etapa").click(); ok(`${d}: vai uma etapa`, await agora() === etapas - 1);
  await no(d).getByRole("button", { name: "4x" }).click(); await botao.click();
  ok(`${d}: repete do começo`, await agora() === 0);
  await pg.waitForFunction((x) => document.querySelector(`[data-demo="${x}"] .tocar`).textContent === "Repetir", d, { timeout: 20000 }).then(() => ok(`${d}: vai até o fim sozinha`, true), () => ok(`${d}: vai até o fim sozinha`, false));
  ok(`${d}: terminou na última etapa`, await agora() === etapas - 1);
}

// ---------- descrição: todos os exemplos, andando etapa por etapa ----------
await ver("descricao");
for (const [i, [produto, texto]] of PRODUTOS.entries()) for (const [tipo, nome] of TIPOS) {
  await no("descricao").getByRole("button", { name: produto }).click(); await no("descricao").getByRole("button", { name: nome, exact: true }).click(); await no("descricao").locator(".tocar").click();
  const p = passosDe(texto, tipo);
  for (let k = 0; k < p.passos.length; k++) { await no("descricao").locator(".trilha button").nth(k).click(); await pg.waitForTimeout(60); }
  await pg.waitForTimeout(1300);
  const r = await pg.evaluate(() => { const l = [...document.querySelectorAll(".letras span")], v = (e, n) => +e.style.getPropertyValue(n); return { texto: l.sort((a, b) => v(a, "--y") - v(b, "--y") || v(a, "--x") - v(b, "--x")).map((x) => x.textContent || " ").join(""), visivel: l.every((x) => getComputedStyle(x).opacity === "1") }; });
  ok(`${produto}, ${tipo}: as letras formam o resultado`, r.texto === p.passos.at(-1).texto && r.visivel, `${i} ${JSON.stringify(r)}`);
}

// ---------- fotos ----------
await ver("fotos");
ok("todas as imagens carregam", await pg.evaluate(async () => { scrollTo({ top: document.body.scrollHeight, behavior: "instant" }); await new Promise((r) => setTimeout(r, 900)); return [...document.images].every((i) => i.complete && i.naturalWidth); }));
ok("sem erro no navegador", !s.erros.length, s.erros.join(" | "));
await s.fechar();

// ---------- quem prefere menos movimento: nada começa sozinho, tudo funciona ----------
const c = await abrirSite({ reducedMotion: "reduce" });
await c.pg.evaluate(() => { location.hash = "easy-sku"; }); await c.pg.waitForTimeout(300);
await c.pg.locator('[data-demo="painel"]').evaluate((e) => e.scrollIntoView({ block: "center" })); await c.pg.waitForTimeout(500);
ok("menos movimento: não começa sozinha", (await c.pg.locator('[data-demo="painel"] .tocar').textContent()) === "Assistir");
await c.pg.locator('[data-demo="painel"] .trilha button').nth(3).click(); ok("menos movimento: as etapas abrem", (await c.pg.locator(".marcador b").textContent()) === "96");
ok("menos movimento: sem erro", !c.erros.length, c.erros.join(" | "));
await c.fechar();

// ---------- os programas dentro da página: cada botão abre a ferramenta certa, com o exemplo ----------
const { FERRAMENTAS } = await import("../../programas/easy-sku/js/registro.js"), { GUIA } = await import("../../programas/westsup/js/guia.js");
for (const largura of [1440, 390]) {
  const d = await abrirSite({ largura, altura: 844 }), links = await d.pg.$$eval('a[href^="#programa-"]', (l) => l.map((a) => a.hash)), vai = async (h) => { await d.pg.evaluate((x) => { location.hash = x; }, h); };
  ok("todas as ferramentas têm botão", FERRAMENTAS.filter((f) => !/configuracoes|cest|curta|ecommerce/.test(f.id)).every((f) => links.includes(`#programa-easy-sku-${f.id}`)) && Object.values(GUIA).every((g) => links.includes(`#programa-westsup-${g.id}`)), links.join(" "));
  const [easy, west] = ["easy-sku", "westsup"].map((n) => d.pg.frameLocator(`#programa-${n} iframe`));
  for (const h of links) {
    const [, nome, id] = /^#programa-(easy-sku|westsup)-?(.*)$/.exec(h); await vai(h);
    if (!id) { await (nome === "easy-sku" ? easy.locator(".painel.ativo .inicio") : west.locator(".painel.ativo .inicio")).waitFor(); certos++; continue; }
    if (nome === "westsup") { await d.pg.waitForTimeout(100); const f = d.pg.frames().find((x) => x.url().includes("programas/westsup/")); ok(`${h}: abre com o exemplo dentro`, await comExemplo(f).then(() => true, () => false)); ok(`${h}: ferramenta certa, sem janela na frente`, (await west.locator(".painel.ativo .guia-aba").getAttribute("aria-label")) === `O que faz: ${Object.keys(GUIA).find((k) => GUIA[k].id === id)}` && await west.locator("dialog[open]").count() === 0); }
    else { const t = easy.locator(".painel.ativo"); await t.locator(".ferramenta").waitFor(); await d.pg.waitForTimeout(700); ok(`${h}: abre a ferramenta`, (await t.locator("h1").textContent()) === ((f) => f.menu || f.nome)(FERRAMENTAS.find((f) => f.id === id))); }
    ok(`${h}: a página não rola`, await d.pg.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth));
  }
  // baixar, voltar pela barra, voltar pela marca do programa e reencontrar tudo como estava
  await vai("programa-easy-sku-planilha-analyzer"); await easy.getByRole("button", { name: "Baixar planilha corrigida", exact: true }).last().waitFor();
  const [arq] = await Promise.all([d.pg.waitForEvent("download"), easy.locator(".painel.ativo").getByRole("button", { name: "Baixar planilha corrigida", exact: true }).click()]);
  ok("baixa pela moldura", arq.suggestedFilename() === "ficha_de_exemplo_CORRIGIDA.xlsx", arq.suggestedFilename());
  await vai("programa-westsup-tamanhos"); await west.locator(".painel.ativo .exemplo-pronto").click(); await west.locator(".aqui.pronto").waitFor();
  const [arq2] = await Promise.all([d.pg.waitForEvent("download"), west.locator(".ex-excel").getByRole("button", { name: /^Baixar: Excel de entrada/ }).click()]);
  ok("baixa o Excel do WESTSUP", /\.xlsx$/.test(arq2.suggestedFilename()), arq2.suggestedFilename());
  await west.locator(".ex-fechar").click(); await d.pg.locator(".voltar").click(); await d.pg.locator("#inicio h1").waitFor(); ok("o canto volta para a página inicial", await d.pg.evaluate(() => location.hash === "#inicio" && !document.documentElement.classList.contains("no-programa")));
  await vai("programa-easy-sku"); await d.pg.waitForTimeout(300); ok("o programa fica como estava", await easy.locator(".painel.ativo").getByText("ficha_de_exemplo.xlsx").first().isVisible());
  if (largura > 800) { await easy.locator(".menu .logo").click(); await d.pg.locator("#easy-sku h1").waitFor(); ok("voltar pela marca do programa", await d.pg.evaluate(() => location.hash === "#easy-sku")); }
  await d.pg.goBack(); await d.pg.waitForTimeout(400); ok("o botão voltar do navegador funciona", await d.pg.evaluate(() => /^#(programa-|inicio)/.test(location.hash)));
  ok(`programas em ${largura}px: sem erro`, !d.erros.length, d.erros.join(" | "));
  await d.fechar();
}
const sozinho = await abrirSite({ pagina: "index.html#programa-westsup-espacos" }); await sozinho.pg.frameLocator("#programa-westsup iframe").locator(".painel.ativo .exemplo-pronto").waitFor(); certos++;
ok("endereço direto da ferramenta", await sozinho.pg.title() === "Programa WESTSUP"); await sozinho.fechar();

console.log(`${certos} certos, ${erros} erros`);
process.exit(erros ? 1 : 0);
