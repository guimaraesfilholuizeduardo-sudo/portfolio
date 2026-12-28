// Abre cada ferramenta e cada subaba, confere que já vêm com o exemplo dentro e que o antes e depois só aparece no clique, com todas as linhas.
// Uso: node programas/westsup/testes/exemplos.mjs [pasta para as capturas]
import { abrirSite, comExemplo } from "./comum.mjs";
const pasta = process.argv[2], celular = process.argv[3] === "cel";
const { pg, erros, fechar } = await abrirSite(celular ? { largura: 390, altura: 780 } : { largura: 1440, altura: 860 });
const ids = process.env.SO ? process.env.SO.split(",") : ["tamanhos", "descricoes", "espacos", "renomear", "titulos", "fotos", "subir", "contas", "engordar", "extrair", "final"];
let falhas = 0;
if (pasta) { await pg.waitForTimeout(300); await pg.screenshot({ path: `${pasta}/inicio.png` }); }
for (const id of ids) {
  await pg.evaluate((i) => { location.hash = i; }, id);
  const subs = pg.locator(".painel.ativo .subabas").first().locator(".subaba");
  await pg.waitForSelector(".painel.ativo .exemplo-pronto");
  for (let i = Math.max(await subs.count(), 1) - 1; i >= 0; i--) {   // termina na primeira, que é a que abre
    if (await subs.count()) await subs.nth(i).click();
    const topo = () => pg.evaluate(() => document.querySelector(".painel.ativo").scrollTop), antes = await topo();
    const cheia = await comExemplo(pg).then(() => true, () => false);
    const r = await pg.evaluate(() => ({ janelas: document.querySelectorAll("dialog[open]").length, largura: document.documentElement.scrollWidth - innerWidth }));
    r.pulou = await topo() - antes;   // encher a ferramenta não pode rolar a página
    if (!cheia || r.janelas || r.pulou || r.largura > 0) { falhas++; console.log("ERRO", id, `tela ${i}`, cheia ? "" : "abriu vazia", JSON.stringify(r)); }
  }
  if (pasta) await pg.screenshot({ path: `${pasta}/aba-${id}.png` });
  await pg.locator(".painel.ativo .exemplo-pronto").click();
  await pg.waitForSelector(".aqui.pronto", { timeout: 90000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(() => {
    const trs = [...document.querySelectorAll("dialog.exemplo tbody tr")];
    return { total: trs.length, espera: document.querySelectorAll("dialog.exemplo .espera").length, aviso: trs.filter((t) => t.classList.contains("duvida")).length,
      vazias: trs.filter((t) => t.classList.contains("feita") && (!t.querySelector(".depois").textContent.trim() || /undefined|NaN/.test(t.textContent))).length,
      semNota: trs.filter((t) => t.classList.contains("feita") && !t.querySelector(".marca")).length,
      placar: [...document.querySelectorAll(".ex-placar strong")].map((x) => x.textContent).join(" / "), resumo: document.querySelector(".ex-pe p").textContent,
      largura: document.documentElement.scrollWidth - innerWidth };
  });
  const ok = !r.espera && !r.vazias && !r.semNota && r.largura <= 0;
  if (!ok) falhas++;
  console.log(ok ? "ok " : "ERRO", id, JSON.stringify(r));
  if (pasta) await pg.screenshot({ path: `${pasta}/ex-${id}.png` });
  await pg.locator(".ex-fechar").click();
}
// o exemplo é só da tela: não fica guardado, e o que a pessoa põe entra no lugar dele
if (!process.env.SO) {
  const certo = (o, sim) => { if (!sim) falhas++; console.log(sim ? "ok " : "ERRO", o); }, p = pg.locator(".painel.ativo");
  const vai = async (id) => { await pg.evaluate((i) => { location.hash = i; }, id); await comExemplo(pg); };
  const guardado = () => pg.evaluate(() => JSON.stringify({ ...localStorage }));
  certo("nada do exemplo fica guardado", !/FIC-|Cadeira Traço/.test(await guardado()));
  await vai("contas");
  await p.getByLabel("Código da ficha:").fill("MINHA-1"); await p.getByLabel("Categoria:").fill("Sofás"); await p.getByLabel("SKUs cadastrados:").fill("12"); await p.getByRole("button", { name: "＋  Adicionar" }).click();
  await pg.waitForTimeout(300);
  certo("o primeiro lançamento tira os de exemplo", await p.locator("tbody tr", { hasText: "MINHA-1" }).count() === 1 && await p.locator("tbody tr", { hasText: "FIC-" }).count() === 0);
  certo("e só ele fica guardado", /MINHA-1/.test(await guardado()) && !/FIC-/.test(await guardado()));
  // colar ou digitar por cima do exemplo tira tudo que era dele, e o Modo 2 não troca o que veio do Modo 1
  const valores = () => pg.evaluate(() => [...document.querySelectorAll(".painel.ativo textarea")].filter((t) => t.offsetParent).map((t) => t.value));
  const colar = async (i, texto) => { await pg.evaluate((t) => navigator.clipboard.writeText(t), texto); await p.locator("textarea").nth(i).click(); await pg.keyboard.press("Control+V"); await pg.waitForTimeout(150); };
  const gerar = async () => { await p.locator(".btn.primario").locator("visible=true").first().click(); await pg.waitForTimeout(300); };
  // escolher uma pasta própria tira da lista as fotos do exemplo, antes de carregar
  await vai("fotos");
  for (const nome of ["Renomeando vistas", "Separando vistas"]) {
    await p.locator(".subaba", { hasText: nome }).click(); await comExemplo(pg);
    const linhas = p.locator(".linha-vista").locator("visible=true"); await linhas.first().waitFor(); await pg.waitForTimeout(300);
    await pg.evaluate(() => { window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle("minha", { create: true }); });
    await p.getByRole("button", { name: "Selecionar…" }).locator("visible=true").first().click(); await pg.waitForTimeout(300);
    certo(`${nome}: a pasta própria tira as fotos do exemplo`, await linhas.count() === 0 && await p.getByRole("textbox").locator("visible=true").first().inputValue() === "minha");
    // com duas pastas carregadas, tirar ou trocar a segunda tira só as fotos dela: a ordem das outras continua, e nada nela muda de nome
    await pg.evaluate(async () => {
      const raiz = await navigator.storage.getDirectory(), foto = await (await fetch("midia/exemplos/" + (await import("./js/exemplos/acervo.js")).VITRINE[0])).blob(), fila = [];
      for (const [pasta, ...nomes] of [["fica", "AAA_2.jpg", "AAA_3.jpg", "CCC_1.jpg"], ["sai", "AAA_4.jpg", "BBB_3.jpg"], ["destino"], ["outra"]]) {
        await raiz.removeEntry(pasta, { recursive: true }).catch(() => {});
        const d = await raiz.getDirectoryHandle(pasta, { create: true });
        for (const n of nomes) { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(new Blob([foto, n])); await w.close(); }   // o nome antigo vai no fim do arquivo
        fila.push(d);
      }
      window.showDirectoryPicker = async () => fila.shift();
      window.noDisco = async (pasta) => { const o = []; for await (const [n, h] of (await raiz.getDirectoryHandle(pasta)).entries()) o.push(`${n}<${(await (await h.getFile()).slice(-9).text())}`); return o.sort().join(); };
    });
    const botao = (texto, n = 0) => p.getByRole("button", { name: texto, exact: true }).locator("visible=true").nth(n), sim = () => pg.getByRole("button", { name: "Sim", exact: true }).click();
    const disco = async () => { await pg.waitForTimeout(800); return [await pg.evaluate(() => noDisco("fica")), await pg.evaluate(() => noDisco("sai"))]; };
    await botao("Selecionar…", 0).click(); await botao("Selecionar…", 2).click(); await botao("Carregar fotos").click(); await linhas.nth(2).waitFor();
    await linhas.first().getByRole("button", { name: "←", exact: true }).nth(1).click();   // AAA fica 3, 2, 4
    if (nome === "Renomeando vistas") {
      await botao("Limpar", 2).click();
      certo(`${nome}: limpar uma pasta tira só as fotos dela`, await linhas.count() === 2);
      await botao("Renomear fotos").click(); await sim();
      const [fica, sai] = await disco();
      certo(`${nome}: a ordem das setas vale no nome final`, fica === "AAA_1.jpg<AAA_3.jpg,AAA_2.jpg<AAA_2.jpg,CCC_1.jpg<CCC_1.jpg");
      certo(`${nome}: nada muda na pasta tirada`, sai === "AAA_4.jpg<AAA_4.jpg,BBB_3.jpg<BBB_3.jpg");
    } else {
      await botao("Selecionar…", 4).click(); await p.getByLabel(/Mover as fotos/).check();
      await linhas.nth(2).getByRole("button", { name: "Tudo → A" }).click(); await botao("Mover fotos (Ctrl+X)").click(); await sim(); await pg.waitForTimeout(800);   // CCC sai da lista
      await botao("Selecionar…", 2).click();
      certo(`${nome}: trocar uma pasta tira só as fotos dela, mantém a ordem e não traz de volta a foto movida`, await linhas.count() === 1 && await pg.evaluate(() => noDisco("destino")) === "CCC_1.jpg<CCC_1.jpg" && /AAA_3[^]*AAA_2/.test(await linhas.first().textContent()) && !/AAA_4/.test(await linhas.first().textContent()));
      await botao("Desfazer último envio").click(); await sim(); await linhas.nth(1).waitFor(); await pg.waitForTimeout(1500);
      certo(`${nome}: desfazer devolve a foto movida, com a miniatura`, await linhas.nth(1).locator("canvas").count() === 1);
    }
  }
  await vai("espacos"); await p.locator("textarea").first().click(); await pg.keyboard.type("meu texto"); await pg.waitForTimeout(150);
  certo("digitar entra no lugar do exemplo", (await valores()).join("|") === "meu texto|");
  await vai("descricoes"); await colar(0, "minha descrição"); const soMinha = await valores(); await gerar();
  certo("colar a descrição tira os campos e a saída do exemplo", soMinha.filter(Boolean).join("|") === "minha descrição" && /minha descrição/i.test((await valores()).at(-1)) && !/Vermelho|lugares/.test((await valores()).at(-1)));
  await vai("renomear"); await colar(0, "MEU-1"); certo("colar as referências tira os nomes e o relatório", (await valores()).join("|") === "MEU-1||");
  await vai("tamanhos"); await colar(0, "10"); certo("colar uma medida tira as outras", (await valores()).join("|") === "10|||");
  await colar(1, "20"); certo("a segunda medida não tira a primeira", (await valores()).join("|") === "10|20||"); await colar(2, "30"); await gerar();
  await p.locator(".subaba").nth(1).click(); await pg.waitForTimeout(600);
  const modo2 = await valores(); certo("o Modo 2 fica com o que veio do Modo 1", /10 cm.*20 cm/.test(modo2[0]) && modo2[0].split("\n").length === 1 && /10/.test(modo2[1]));
  // com a internet lenta, o botão espera as fotos do exemplo, e quem começa com o próprio dado não espera
  const lento = await abrirSite({ largura: 1440, altura: 860 }), q = lento.pg.locator(".painel.ativo"), rodar = q.getByRole("button", { name: "Renomear imagens", includeHidden: true });
  let soltarFotos; const fotos = new Promise((ok) => { soltarFotos = ok; });
  await lento.pg.route("**/midia/exemplos/**", async (r) => { await fotos; await r.continue(); });
  await lento.pg.evaluate(() => { location.hash = "renomear"; }); await lento.pg.waitForFunction(() => document.querySelector(".painel.ativo textarea")?.value);
  certo("o botão espera as fotos do exemplo", await rodar.evaluate((b) => b.inert) && await q.locator(".espera-exemplo").count() === 1);
  soltarFotos(); await q.locator(".espera-exemplo").waitFor({ state: "detached" }); await rodar.click();
  const aviso = lento.pg.locator(".fundo-dialogo"); await aviso.waitFor(); const dito = await aviso.innerText();
  certo("com as fotos, o botão roda sem pedir a pasta", /serão copiadas/.test(dito)); await aviso.getByRole("button", { name: "Não" }).click();
  await lento.pg.unroute("**/midia/exemplos/**"); await lento.pg.route("**/midia/exemplos/**", () => {});   // estas nunca chegam
  await lento.pg.evaluate(() => { location.hash = "subir"; }); await q.locator(".espera-exemplo").waitFor();
  await q.locator("textarea").first().click(); await lento.pg.keyboard.type("MEU-1");
  certo("quem digita antes das fotos não espera", await q.locator(".espera-exemplo").count() === 0 && await q.locator(".btn.primario").first().evaluate((b) => !b.inert));
  await lento.fechar();
}
console.log("erros:", erros.length ? erros : "nenhum", "| falhas:", falhas);
await fechar();
process.exit(falhas || erros.length ? 1 : 0);
