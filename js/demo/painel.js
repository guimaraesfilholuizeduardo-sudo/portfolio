// Demonstração: os SKUs pintados de amarelo na planilha viram o painel. Cada quadradinho é um SKU, do começo ao fim: ele só muda de lugar.
// Os números vêm da mesma conta do programa (nucleo/ciclos.js e nucleo/resumo.js), sobre um histórico inventado.
import { el } from "../../programas/easy-sku/js/ui/dom.js";
import { criarTocador, calmo } from "./tocador.js";
import { Ciclos } from "../../programas/easy-sku/js/nucleo/ciclos.js";
import { resumir } from "../../programas/easy-sku/js/nucleo/resumo.js";
import { iso, lerDia, somarDias, ddmm } from "../../programas/easy-sku/js/nucleo/datas.js";
import { historicoDeExemplo } from "../../programas/easy-sku/js/exemplos/planilhas.js";

const AGORA = new Date(2026, 11, 17, 15), HOJE = iso(AGORA), LIVRES = 160, TROCA = 950, ESPERA = 520;
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export function demoPainel() {
  const historico = historicoDeExemplo(AGORA), ciclos = new Ciclos(historico), r = resumir(ciclos, AGORA), todos = ciclos.todas().flatMap((c, s) => c.entries.map((e) => ({ ...e, s }))), semanas = ciclos.todas();
  const inicio = ciclos.ativo.start, dias = Array.from({ length: 7 }, (_, i) => somarDias(inicio, i)), pessoas = [...new Set(todos.map((e) => e.resp))].map((n) => [n, todos.filter((e) => e.resp === n).length]).sort((a, b) => b[1] - a[1]);
  const faltam = r.previsao - r.semana, novo = () => ({ x: 0, y: 0, w: 0, h: 0, a: 0, k: 0 });
  // um item por SKU cadastrado, depois os códigos ainda livres e, no fim, os que a previsão espera
  const itens = [...todos.map((e, i) => ({ tipo: "sku", e, i })), ...Array.from({ length: LIVRES }, (_, i) => ({ tipo: "livre", i: todos.length + i })), ...Array.from({ length: Math.round(faltam) }, (_, i) => ({ tipo: "falta", i }))].map((x) => ({ ...x, de: novo(), para: novo(), agora: novo(), espera: 0 }));
  const skus = itens.slice(0, todos.length), livres = itens.slice(todos.length, todos.length + LIVRES), previstos = itens.slice(todos.length + LIVRES);

  const tela = el("canvas", { "aria-hidden": "true" }), numero = el("b"), legenda = el("span"), palco = el("div.palco.painel-demo", {}, tela, el("p.marcador", {}, numero, legenda));
  const c = tela.getContext("2d");
  let W = 0, H = 0, etapa = 0, fracao = 0, rotulos = [], comecou = 0, pedido = 0, cores = {}, grade = null;

  const lerCores = () => { const s = getComputedStyle(tela), v = (n) => s.getPropertyValue(n).trim(); cores = { papel: v("--papel"), linha: v("--linha"), tinta: v("--tinta"), suave: v("--suave"), amarelo: v("--amarelo"), sobre: v("--sobre-amarelo"), azul: v("--azul"), fonte: v("--letra") }; };
  const estreito = () => W < 720;
  /** Onde os quadradinhos podem ficar: o número grande ocupa a esquerda ou, no celular, o alto. */
  const area = () => (estreito() ? { x: 16, y: 132, w: W - 32, h: H - 132 - 34 } : { x: W * 0.3, y: 34, w: W * 0.7 - 34, h: H - 34 - 48 });

  const sumir = (lista) => lista.forEach((t) => { Object.assign(t.para, { ...t.agora, a: 0 }); });
  /** Pilhas lado a lado, de baixo para cima. grupos: [{ nome, itens, fantasmas, nota }] */
  function pilhas(grupos, porLinha, a = area()) {
    const passo = a.w / grupos.length, maior = Math.max(...grupos.map((g) => g.itens.length + (g.fantasmas?.length || 0))), base = a.y + a.h;
    const lado = Math.min((passo * 0.78) / porLinha, (a.h - 26) / Math.ceil(maior / porLinha), 40), vao = Math.max(1, lado * 0.12);
    grupos.forEach((g, n) => {
      const x0 = a.x + passo * (n + 0.5) - (porLinha * lado) / 2, tudo = [...g.itens, ...(g.fantasmas || [])];
      tudo.forEach((t, k) => { t.para = { x: x0 + (k % porLinha) * lado, y: base - (Math.floor(k / porLinha) + 1) * lado, w: lado - vao, h: lado - vao, a: 1, k: 0 }; });
      const alto = Math.ceil(tudo.length / porLinha) * lado;
      rotulos.push({ t: g.nome, x: x0 + (porLinha * lado) / 2, y: base + 20, forte: g.forte }, { t: g.nota ?? String(g.itens.length || ""), x: x0 + (porLinha * lado) / 2, y: base - alto - 9, forte: true, leve: g.leve });
    });
  }

  const ARRANJOS = {
    /** De perto: dá para ler o código em cada célula. */
    planilha() {
      const colunas = Math.max(3, Math.round(W / (estreito() ? 92 : 112))), l = W / colunas, h = estreito() ? 26 : 29, linhas = Math.ceil(H / h), cabem = colunas * linhas, fim = todos.length + Math.floor(cabem * 0.26), comeco = Math.max(0, fim - cabem);
      sumir(itens);
      for (let k = 0; k < cabem && comeco + k < todos.length + LIVRES; k++) itens[comeco + k].para = { x: Math.floor(k / linhas) * l, y: (k % linhas) * h, w: l, h, a: 1, k: 1 };
      grade = { comeco, fim: Math.min(comeco + cabem, todos.length) };
    },
    /** De longe: a planilha inteira. */
    inteira() {
      const a = estreito() ? { x: 16, y: 132, w: W - 32, h: H - 150 } : { x: W * 0.3, y: 30, w: W * 0.7 - 30, h: H - 60 }, n = todos.length + LIVRES, colunas = Math.ceil(Math.sqrt((n * a.w) / a.h / 2)), linhas = Math.ceil(n / colunas), w = a.w / colunas, h = a.h / linhas;
      sumir(previstos);
      [...skus, ...livres].forEach((t, i) => { t.para = { x: a.x + Math.floor(i / linhas) * w, y: a.y + (i % linhas) * h, w: w - 1.5, h: h - 1.5, a: 1, k: 0 }; });
    },
    dia() {
      sumir(itens);
      const a = area(), ontem = somarDias(HOJE, -1), meus = skus.filter((t) => t.e.date === HOJE), outros = skus.filter((t) => t.e.date === ontem), colunas = estreito() ? 4 : 6, w = a.w / colunas, linhas = Math.ceil(meus.length / colunas), h = Math.min(estreito() ? 36 : 64, (a.h * 0.72) / linhas);
      meus.forEach((t, k) => { t.para = { x: a.x + (k % colunas) * w, y: a.y + Math.floor(k / colunas) * h, w: w - 5, h: h - 5, a: 1, k: 1 }; });
      const y = a.y + linhas * h + 44, lado = Math.min(24, a.w / outros.length);
      outros.forEach((t, k) => { t.para = { x: a.x + k * lado, y, w: lado - 3, h: lado - 3, a: 0.5, k: 0 }; });
      rotulos.push({ t: `Ontem foram ${outros.length}`, x: a.x, y: y - 14, esquerda: true });
    },
    semana() {
      sumir(itens);
      let usados = 0;
      const abertos = dias.filter((d) => d > HOJE);
      pilhas(dias.map((d) => {
        const meus = skus.filter((t) => t.e.date === d), i = abertos.indexOf(d), quantos = i < 0 ? 0 : Math.round((previstos.length * (i + 1)) / abertos.length) - usados, fantasmas = previstos.slice(usados, usados + quantos);
        usados += quantos;
        return { nome: SEMANA[lerDia(d).getUTCDay()], itens: meus, fantasmas, forte: d === HOJE, nota: i < 0 ? undefined : `+${quantos}`, leve: i >= 0 };
      }), estreito() ? 2 : 3);
    },
    mes() {
      sumir(itens);
      const a = area(), primeiro = HOJE.slice(0, 8) + "01", vazio = lerDia(primeiro).getUTCDay(), total = 31, linhas = Math.ceil((vazio + total) / 7), w = a.w / 7, h = (a.h + 14) / linhas;
      for (let d = 1; d <= total; d++) {
        const data = HOJE.slice(0, 8) + String(d).padStart(2, "0"), n = vazio + d - 1, x = a.x + (n % 7) * w, y = a.y + 12 + Math.floor(n / 7) * h, meus = skus.filter((t) => t.e.date === data), porLinha = 8, lado = Math.min((w - 16) / porLinha, (h - 24) / 5);
        rotulos.push({ t: String(d), x: x + 4, y: y + 8, esquerda: true, forte: data === HOJE, caixa: { x, y: y - 6, w: w - 6, h: h - 6, hoje: data === HOJE } });
        meus.forEach((t, k) => { t.para = { x: x + 5 + (k % porLinha) * lado, y: y + 16 + Math.floor(k / porLinha) * lado, w: lado - 1, h: lado - 1, a: 1, k: 0 }; });
      }
    },
    semanas() {
      sumir(itens);
      pilhas(semanas.map((s, n) => ({ nome: ddmm(s.start), itens: skus.filter((t) => t.e.s === n), fantasmas: n === semanas.length - 1 ? previstos : [], forte: n === semanas.length - 1 })), estreito() ? 5 : 7);
    },
    pessoas() {
      sumir(itens);
      const a = area(), faixa = a.h / pessoas.length, linhas = estreito() ? 7 : 6, lado = Math.min((faixa - 34) / linhas, a.w / Math.ceil(pessoas[0][1] / linhas));
      pessoas.forEach(([n, q], p) => {
        const y = a.y + faixa * p;
        rotulos.push({ t: `${n}, ${q}`, x: a.x, y: y + 12, esquerda: true, forte: true });
        skus.filter((t) => t.e.resp === n).forEach((t, k) => { t.para = { x: a.x + Math.floor(k / linhas) * lado, y: y + 22 + (k % linhas) * lado, w: lado - 1.2, h: lado - 1.2, a: 1, k: 0 }; });
      });
    },
  };

  const mil = (n) => n.toLocaleString("pt-BR"), media = Math.round(r.semana / r.dia * 10) / 10;
  const ETAPAS = [
    { id: "planilha", nome: "A planilha", dura: 5200, texto: "A equipe tinha uma planilha com os códigos de SKU livres. Quem usava um código no cadastro pintava a célula de amarelo.", n: null, legenda: "" },
    { id: "inteira", nome: "O programa lê a cor", dura: 4200, texto: "O Easy SKU abre a planilha e procura as células amarelas. Amarelo quer dizer cadastrado.", n: (f) => Math.round(todos.length * Math.min(1, f * 1.15)), legenda: "SKUs cadastrados" },
    { id: "dia", nome: "No dia", dura: 4200, texto: "Ele compara com a última leitura e separa o que entrou hoje.", n: r.hoje, legenda: "SKUs hoje" },
    { id: "semana", nome: "Na semana", dura: 5200, texto: `Foram ${r.semana} em ${r.dia} dias, ou ${mil(media)} por dia. Nesse ritmo, a semana fecha com ${r.previsao}. O pontilhado é a previsão.`, n: r.semana, legenda: `na semana, com previsão de ${r.previsao}` },
    { id: "mes", nome: "No mês", dura: 4600, texto: "Os mesmos SKUs, cada um no dia em que entrou.", n: r.mes, legenda: "SKUs em dezembro" },
    { id: "semanas", nome: "Semana a semana", dura: 5000, texto: "Com as semanas lado a lado, dava para ver como estava o fluxo do cadastro.", n: Math.round(r.media), legenda: "por semana, em média" },
    { id: "pessoas", nome: "Por pessoa", dura: 4600, texto: "E quanto cada pessoa cadastrou. Isso dava visão para os gerentes.", n: pessoas.length, legenda: "pessoas no cadastro" },
  ];

  const suave = (k) => 1 - (1 - k) ** 4;
  function mover(agora) {
    let falta = false;
    for (const t of itens) {
      const k = calmo ? 1 : Math.min(1, Math.max(0, (agora - comecou - t.espera) / TROCA)), s = suave(k);
      if (k < 1) falta = true;
      for (const p of ["x", "y", "w", "h", "a", "k"]) t.agora[p] = t.de[p] + (t.para[p] - t.de[p]) * s;
    }
    return falta;
  }
  function desenhar() {
    c.clearRect(0, 0, W, H); c.textBaseline = "middle"; c.textAlign = "center";
    const naPlanilha = etapa === 0, lendo = etapa === 1, pintadoAte = naPlanilha ? grade.fim - Math.round((1 - fracao) * 46) : Infinity;
    const lido = lendo ? itens[0].para.x + (W - itens[0].para.x) * Math.min(1, fracao * 1.15) : Infinity;
    for (const r of rotulos) if (r.caixa) { c.strokeStyle = r.caixa.hoje ? cores.azul : cores.linha; c.lineWidth = r.caixa.hoje ? 2 : 1; c.strokeRect(r.caixa.x + 0.5, r.caixa.y + 0.5, r.caixa.w, r.caixa.h); }
    for (const t of itens) {
      const q = t.agora; if (q.a < 0.02 || q.w < 0.3) continue;
      c.globalAlpha = q.a;
      if (t.tipo === "falta") { c.strokeStyle = cores.azul; c.lineWidth = 1.2; c.setLineDash([3, 2]); c.strokeRect(q.x + 0.6, q.y + 0.6, q.w - 1.2, q.h - 1.2); c.setLineDash([]); continue; }
      const amarelo = t.tipo === "sku" && t.i < pintadoAte;
      c.fillStyle = amarelo ? cores.amarelo : cores.papel; c.fillRect(q.x, q.y, q.w, q.h);
      if (q.k > 0.05 || !amarelo) { c.strokeStyle = cores.linha; c.lineWidth = 1; c.strokeRect(q.x + 0.5, q.y + 0.5, q.w, q.h); }
      if (lendo && amarelo && q.x < lido && q.x > lido - 70) { c.fillStyle = cores.azul; c.globalAlpha = q.a * (1 - (lido - q.x) / 70); c.fillRect(q.x, q.y, q.w, q.h); }
      if (q.k > 0.5 && q.w > 40) { c.globalAlpha = q.a * (q.k * 2 - 1); c.fillStyle = amarelo ? cores.sobre : cores.suave; c.font = `500 ${estreito() ? 14 : 15}px ${cores.fonte}`; c.fillText(String(700200 + t.i), q.x + q.w / 2, q.y + q.h / 2 + 1); }
    }
    c.globalAlpha = 1;
    if (naPlanilha) {   // a seleção azul do Excel, com o nome de quem está cadastrando
      const t = itens[Math.max(0, Math.min(grade.fim - 1, pintadoAte))], q = t.agora, nome = t.e?.resp || "";
      if (q.a > 0.5) {
        c.strokeStyle = cores.azul; c.lineWidth = 3; c.strokeRect(q.x, q.y, q.w, q.h);
        c.font = `600 15px ${cores.fonte}`; const l = c.measureText(nome).width + 18, x = Math.min(q.x + q.w + 4, W - l - 4), y = q.y + q.h + 4;
        c.fillStyle = cores.azul; c.beginPath(); c.roundRect(x, y, l, 25, 6); c.fill(); c.fillStyle = cores.papel; c.fillText(nome, x + l / 2, y + 14);
      }
    }
    if (lendo && lido < W - 20) { c.fillStyle = cores.azul; c.fillRect(lido, 12, 3, H - 24); }
    const k = calmo ? 1 : Math.min(1, Math.max(0, (performance.now() - comecou - 600) / 500));
    for (const r of rotulos) { c.globalAlpha = k; c.textAlign = r.esquerda ? "left" : "center"; c.fillStyle = r.leve ? cores.azul : r.forte ? cores.tinta : cores.suave; c.font = `${r.forte ? 650 : 500} ${estreito() ? 13 : 16}px ${cores.fonte}`; c.fillText(r.t, r.x, r.y); }
    c.globalAlpha = 1;
  }
  function quadroNovo(t) { pedido = 0; if (!grade) return; const falta = mover(t); desenhar(); if (falta || t - comecou < 1300) pedir(); }
  const pedir = () => { if (!pedido) pedido = requestAnimationFrame(quadroNovo); };
  function arrumar(animar) {
    if (!W) return;
    rotulos = [];
    for (const t of itens) t.de = { ...t.agora };
    ARRANJOS[ETAPAS[etapa].id]();
    itens.forEach((t, i) => { if (t.de.a < 0.02 && t.para.a > 0.02) Object.assign(t.de, { ...t.para, a: 0, y: t.para.y + 30 }); t.espera = animar ? (t.tipo === "falta" ? 700 + t.i * 14 : (i / itens.length) * ESPERA) : 0; });
    comecou = animar ? performance.now() : performance.now() - 5000;
    pedir();
  }
  function medir() { const q = palco.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!q.width) return; W = q.width; H = q.height; tela.width = W * d; tela.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); lerCores(); arrumar(false); }
  function contar(f) { const { n } = ETAPAS[etapa]; numero.textContent = n === null ? "" : mil(typeof n === "function" ? n(f) : n); }

  const t = criarTocador({ nome: "painel de SKUs", etapas: ETAPAS, palco,
    mostrar(i, { animar }) { etapa = i; fracao = 0; palco.classList.toggle("sem-numero", ETAPAS[i].n === null); legenda.textContent = ETAPAS[i].legenda; contar(0); arrumar(animar); },
    quadro(f) { fracao = f; contar(f); if (etapa < 2) pedir(); } });
  new ResizeObserver(medir).observe(palco);
  document.fonts?.ready.then(() => { lerCores(); pedir(); });
  return t.raiz;
}
