// Sobe o site em um servidor local e abre o Chromium (Playwright) para os testes de tela.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url), raiz = new URL("../..", import.meta.url).pathname;
const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".wasm": "application/wasm", ".webp": "image/webp" };

export async function abrirSite({ largura = 1440, altura = 900, tema = "light", pagina = "index.html", ...contexto } = {}) {
  const { chromium } = require("playwright");
  const srv = http.createServer(async (q, r) => {
    const url = decodeURIComponent(q.url.split("?")[0]);
    try { const p = join(raiz, normalize(url === "/" ? "/index.html" : url)), dados = await readFile(p); r.writeHead(200, { "content-type": tipos[extname(p)] || "application/octet-stream" }); r.end(dados); } catch { r.writeHead(404); r.end(); }
  });
  await new Promise((ok) => srv.listen(0, ok));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: largura, height: altura }, colorScheme: tema, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"], ...contexto });
  const pg = await ctx.newPage(), erros = [], base = `http://localhost:${srv.address().port}/`;
  pg.on("pageerror", (e) => erros.push(String(e)));
  pg.on("console", (m) => { if (m.type() === "error") erros.push(m.text()); });
  await pg.goto(base + pagina);
  return { pg, ctx, base, erros, fechar: async () => { await b.close(); srv.close(); } };
}

/** Espera a ferramenta aberta do WESTSUP estar com o exemplo dentro (campos ou linhas preenchidos). */
export const comExemplo = (quadro) => quadro.waitForFunction(() => {
  const a = document.querySelector(".painel.ativo"), visiveis = (s) => [...(a?.querySelectorAll(s) || [])].filter((e) => e.offsetParent);
  return visiveis("textarea, input[readonly]").filter((e) => e.value).length > 1 || visiveis("tbody tr, .linha-vista").length > 2;
}, null, { timeout: 30000 });
