// A página do portfólio: a entrada, a página de cada portfólio, o programa de cada um, demonstrações e listas das ferramentas.
import { el } from "../programas/easy-sku/js/ui/dom.js";
import { icone } from "../programas/easy-sku/js/ui/icones.js";
import { calmo } from "./demo/tocador.js";
import { demoPainel } from "./demo/painel.js";
import { demoDescricao } from "./demo/descricao.js";
import { demoFotos } from "./demo/fotos.js";
import { motores } from "./demo/passos.js";
import { CATEGORIAS_DE_EXEMPLO as categorias } from "../programas/easy-sku/js/exemplos/listas.js";
import { MACROS_DE_EXEMPLO } from "../programas/easy-sku/js/exemplos/macros.js";
import { PRODUTOS } from "../programas/easy-sku/js/exemplos/ficha.js";
import { formatarCodigo } from "../programas/easy-sku/js/nucleo/codigos.js";
import { buscarRegistros } from "../programas/easy-sku/js/nucleo/consulta.js";
import { abertura } from "../programas/easy-sku/js/nucleo/docx.js";
import { ligarCena } from "./cena.js";
import { abrirPrograma, lerEndereco } from "./programas.js";

const $ = (s) => document.querySelector(s), raiz = document.documentElement;

// ---------------- demonstrações: uma que falhe não derruba as outras ----------------
for (const [nome, criar] of Object.entries({ painel: demoPainel, descricao: demoDescricao, fotos: demoFotos })) {
  try { $(`[data-demo="${nome}"]`).append(criar()); } catch (e) { console.error(`A demonstração ${nome} não abriu:`, e); }
}

// ---------------- entrada ----------------
for (const entrar of document.querySelectorAll(".entrar")) entrar.append(icone("proxima"));
const cena = $("#cena");
let blocos = null;
try { blocos = ligarCena(cena, { parada: calmo }); } catch (e) { console.warn("A cena de abertura não abriu:", e.message); }
if (blocos) blocos.mudar($(".cartao.easy-sku"), { abaixoDe: $(".easy-sku .cartao-frase") }); else { cena.hidden = true; raiz.classList.add("sem-cena"); }

// ---------------- os móveis do cartão do WESTSUP: a foto aparece na hora e o 3D, que é pesado, só chega depois, com a página pronta ----------------
async function ligarMoveis() {
  const cartao = $(".cartao.westsup"), tela = el("canvas.moveis-3d", { "aria-hidden": "true" }), { criarCena } = await import("./moveis/cena.js");
  cartao.append(tela);
  const medir = () => { const r = cartao.getBoundingClientRect(), y = cartao.querySelector(".cartao-frase").getBoundingClientRect().bottom - r.top; return { largura: tela.clientWidth, altura: tela.clientHeight, area: { x: r.width * 0.04, y, w: r.width * 0.92, h: (r.height - y) * 0.95 } }; };
  let moveis;
  try { moveis = await criarCena(tela, { fundo: getComputedStyle(cartao).backgroundColor, medir }); } catch (e) { tela.remove(); throw e; }
  let aVista = false;
  const ajustar = () => { if (tela.isConnected) moveis.rodar(aVista && !document.hidden); };
  new IntersectionObserver(([e]) => { aVista = e.isIntersecting; ajustar(); }).observe(tela);
  document.addEventListener("visibilitychange", ajustar);
  new ResizeObserver(() => { if (tela.isConnected) moveis.redimensionar(); }).observe(tela);
  cartao.addEventListener("pointermove", (e) => { const r = cartao.getBoundingClientRect(); moveis.ponteiro(e.clientX - r.left, e.clientY - r.top); }, { passive: true });
  cartao.addEventListener("pointerleave", () => moveis.sairPonteiro());
  tela.addEventListener("webglcontextlost", () => { tela.remove(); moveis.desligar(); });
  tela.classList.add("pronto");
}
if (!calmo && blocos) new IntersectionObserver(([e], o) => {
  if (!e.isIntersecting) return;
  o.disconnect();
  const ligar = () => (window.requestIdleCallback || setTimeout)(() => ligarMoveis().catch((erro) => console.warn("Os móveis ficaram parados:", erro.message)));
  if (document.readyState === "complete") ligar(); else addEventListener("load", ligar, { once: true });
}).observe($(".cartao.westsup"));

// ---------------- cada portfólio tem a própria página: o endereço (#easy-sku, #painel...) diz qual aparece ----------------
const vistas = [...document.querySelectorAll(".vista")], portfolioDe = { "vista-easy-sku": "easy-sku", "vista-westsup": "westsup" };
/** O pedaço que cresce ou encolhe na passagem: o quadradinho na entrada, a abertura dentro do portfólio. */
const janela = (vista, nome) => (vista.id === "inicio" ? $(`.cartao.${nome}`) : vista.querySelector(".entrada"));
const TITULO = document.title;
let endereco = null;

function mostrar(vista) {
  for (const v of vistas) v.hidden = v !== vista;
  raiz.classList.toggle("no-programa", vista.classList.contains("programa"));
  raiz.classList.toggle("longe-do-inicio", vista.id !== "inicio");
  document.title = vista.dataset.titulo || TITULO;
  for (const a of document.querySelectorAll(".barra-site nav a")) a.toggleAttribute("aria-current", vista.contains($(a.hash)) || vista.id === `programa-${a.hash.slice(1)}`);
  if (!blocos) return;
  if (vista.id === "inicio") blocos.mudar($(".cartao.easy-sku"), { abaixoDe: $(".cartao.easy-sku .cartao-frase") });
  if (vista.id === "vista-easy-sku") blocos.mudar(vista.querySelector(".entrada"), { abaixoDe: vista.querySelector(".entrada .abre"), deitada: matchMedia("(min-width: 1241px)") });
}
const topo = () => scrollTo({ top: 0, behavior: "instant" });   // duas vezes: uma rolagem suave que ainda estava andando continuaria na página nova
function abrir(hash, { chegando = false } = {}) {
  const programa = lerEndereco(hash);
  if (programa) { entrarNoPrograma(programa, hash.slice(1)); return; }
  const alvo = (hash.length > 1 && document.getElementById(hash.slice(1))) || $("#inicio"), vista = alvo.closest(".vista") || $("#inicio"), inteira = alvo === vista || alvo.classList.contains("entrada");
  if (endereco === alvo.id) return;
  endereco = alvo.id;
  if (!vista.hidden && !chegando) { if (inteira) scrollTo({ top: 0 }); else alvo.scrollIntoView(); return; }
  const antes = vistas.find((v) => !v.hidden), nome = portfolioDe[vista.id] || portfolioDe[antes.id], titulo = vista.querySelector("h1");
  const trocar = () => { mostrar(vista); if (!chegando) { titulo.tabIndex = -1; titulo.focus({ preventScroll: true }); } if (inteira) { topo(); requestAnimationFrame(topo); } else alvo.scrollIntoView({ behavior: "instant" }); };
  const daEntrada = antes.id === "inicio" || vista.id === "inicio";
  if (chegando || calmo || !document.startViewTransition || !inteira) { trocar(); return; }
  const de = daEntrada && scrollY < innerHeight / 2 ? janela(antes, nome) : null;
  if (de) de.style.viewTransitionName = "portfolio";
  const passagem = document.startViewTransition(() => { trocar(); if (de) { de.style.viewTransitionName = ""; janela(vista, nome).style.viewTransitionName = "portfolio"; } });
  passagem.finished.catch(() => {}).finally(() => { if (de) janela(vista, nome).style.viewTransitionName = ""; });
  passagem.ready.catch(() => {});
}
/** O programa ocupa a tela inteira, abaixo da barra. */
function entrarNoPrograma(programa, id) {
  if (endereco === id) return;
  endereco = id;
  const vista = $(`#programa-${programa.nome}`);
  mostrar(vista); scrollTo({ top: 0, behavior: "instant" });
  abrirPrograma(programa, vista);
}
document.addEventListener("click", (e) => {
  const link = e.target.closest?.('a[href^="#"]');
  if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey) queueMicrotask(() => { if (endereco === link.hash.slice(1)) endereco = null; abrir(link.hash); });
});
addEventListener("hashchange", () => abrir(location.hash));
abrir(location.hash, { chegando: true });

// ---------------- as outras ferramentas do Easy SKU: antes e depois feitos pela própria regra ----------------
const lado = (nome, ...dentro) => el("span.lado", {}, el("small", {}, nome), ...dentro), dado = (texto, classe = "") => el("span.dado" + classe, {}, texto);
const procura = (lista, termo) => buscarRegistros(lista.slice(1), termo).slice(0, 2).map((l) => dado(l[1], ".saiu")), macro = MACROS_DE_EXEMPLO[2], problema = "falta um dígito no NCM", ficha = PRODUTOS[9];
$("#lista-easy-sku").append(...[
  ["ficha", "planilha-analyzer", "Conferir ficha", "A ficha chegava com no mínimo 50 descrições, fora do nosso padrão. O programa corrigia a ficha inteira de uma vez.", lado("Na ficha que chegava", dado(ficha.longa)), lado("Na ficha corrigida", dado(motores.longa.linha(ficha.longa, ficha.marca).texto, ".saiu"))],
  ["codigo", "ncm", "NCM e CEST", "Conferia a quantidade de dígitos e colocava os pontos no lugar.", lado("Chegava", dado("84818019"), dado("1007900")), lado("Saía", dado(formatarCodigo("84818019", "NCM").texto, ".saiu"), dado(formatarCodigo("1007900", "CEST").texto, ".saiu"))],
  ["etiqueta", "consulta-rapida", "Marcas e categorias", "Achava o código de uma marca ou categoria enquanto a gente digitava.", lado("Digitava", dado("tor")), lado("Aparecia", ...procura(categorias, "tor"))],
  ["pasta", "process-localizator", "Achar processo", "Procurava as planilhas de um processo em uma pasta e nas subpastas.", lado("Digitava", dado("48257")), lado("Aparecia", dado("48257_lote1.xlsx", ".saiu"))],
  ["alerta", "relatorios-de-erro", "Relatório de erros", "Registrava problemas de cadastro em Word, com título, texto e print.", lado("Escrevia", dado(problema)), lado("No Word", dado(`${abertura(0)} ${problema}.`, ".saiu"))],
  ["macro", "banco-de-macros", "Macros do Excel", "Guardava as macros para achar e copiar rápido.", lado("Procurava", dado(macro.name)), lado("Pronto para copiar", dado(macro.code.trim().split("\n").at(-2).trim(), ".saiu"))],
].map(([i, id, nome, texto, ...amostra]) => el("li", {}, icone(i), el("b", {}, nome), el("span.para-que", {}, texto), el("span.amostra", {}, ...amostra), el("a.btn", { href: `#programa-easy-sku-${id}`, "aria-label": `Abrir com o exemplo: ${nome}` }, "Abrir com o exemplo"))));

// ---------------- as outras ferramentas do WESTSUP ----------------
$("#lista-westsup").append(...[
  ["sofa", "descricoes", "Concat de Descrições", "Deixava as descrições no formato do site: um tópico por linha, sem emojis nem espaços sobrando."],
  ["cogumelo", "subir", "Renomear para Subir", "Achava a referência no nome que o fornecedor deu para a foto e trocava pelo ID do produto."],
  ["estante", "tamanhos", "Concat de Tamanhos", "Transformava colunas de medidas no texto pronto para o site."],
  ["vaso", "espacos", "Limpar Espaços", "Tirava espaços e caracteres invisíveis das células."],
  ["luminaria", "titulos", "Configurador de Descrição", "Montava títulos curtos a partir de descrições longas."],
  ["cadeira", "renomear", "Renomear Imagens", "Trocava o nome de centenas de fotos usando duas colunas."],
  ["pufe", "engordar", "Engordando Imagens", "Deixava cada imagem com o tamanho mínimo exigido."],
  ["mesa", "extrair", "Extraindo Fotos", "Separava só as fotos dos códigos de uma lista."],
  ["espelho", "final", "Separando por Final", "Pegava todas as fotos que terminavam com _01, _02 e assim por diante."],
  ["comoda", "contas", "Contabilizador", "Somava fichas e SKUs por dia, semana e categoria."],
].map(([peca, id, nome, texto]) => el("li", {}, el("img", { src: `programas/westsup/midia/pecas/${peca}.webp`, alt: "", width: "96", height: "96", loading: "lazy" }), el("b", {}, nome), el("span", {}, texto), el("a.btn", { href: `#programa-westsup-${id}`, "aria-label": `Abrir com o exemplo: ${nome}` }, "Abrir com o exemplo"))));

// ---------------- 7.000, contados uma vez quando aparecem ----------------
const mil = $("#sete-mil");
if (!calmo) new IntersectionObserver((vistos, o) => {
  if (!vistos[0].isIntersecting) return;
  o.disconnect();
  const de = performance.now(), contar = (t) => { const k = Math.min(1, Math.max(0, (t - de) / 1400)); mil.textContent = Math.round(7000 * (1 - (1 - k) ** 3)).toLocaleString("pt-BR"); if (k < 1) requestAnimationFrame(contar); };
  requestAnimationFrame(contar);
}, { threshold: 0.6 }).observe(mil);
