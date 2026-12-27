// Mostra uma planilha na tela, com guias, antes e depois da correção e o motivo de cada mudança.
//   const v = verPlanilha()
//   await v.mostrar({ antes, depois, mudancas })   antes e depois: livros abertos
//   mudancas: [{ guia, linha, coluna, antes, depois, notas, erro }]   guia: a do livro "antes"; erro: célula marcada, mas não corrigida
import { el, botao, plural } from "./dom.js";
import { aparencia, refazerConta } from "../nucleo/aparencia.js";
import { letraDaColuna, numeroDaColuna } from "../nucleo/livro.js";

const MAX_LINHAS = 300, MAX_COLUNAS = 400, SOBRA = 2, MARGEM = 44, TOPO = 24;
const chave = (l, c) => `${l},${c}`, endereco = (l, c) => letraDaColuna(c) + l;

export function verPlanilha() {
  let dados = null, atual = 0, corrigida = false, escolhida = null, comOcultas = false;
  const nome = el("output.nome-celula"), conteudo = el("div.conteudo-celula"), porque = el("div.porque", { "aria-live": "polite" });
  const grade = el("div.grade", { tabIndex: 0, role: "region", "aria-label": "Planilha" }), guias = el("div.abas-planilha", { role: "tablist" }), conta = el("span.conta");
  const lado = [["Como chegou", false], ["Corrigida", true]].map(([t, v]) => el("button", { type: "button", onclick: () => trocarLado(v) }, t));
  const passar = (n) => { const m = dados.mudancas; if (!m.length) return; const i = m.indexOf(escolhida?.mudanca), daqui = m.findIndex((x) => dados.folhas.findIndex((f) => f.guia === x.guia) >= atual); irPara(m[i < 0 ? Math.max(0, daqui) : (i + n + m.length) % m.length]); };
  const anterior = botao("Anterior", () => passar(-1)), proxima = botao("Próxima correção", () => passar(1), "primario");
  const ocultas = el("button.btn.leve", { type: "button", onclick: () => { comOcultas = !comOcultas; desenhar(true); } });
  const barra = el("div.barra-planilha", {}, el("div.lados", { role: "group", "aria-label": "Versão da ficha" }, lado), el("div.passos-planilha", {}, conta, anterior, proxima)),
    raiz = el("section.planilha", {}, barra,
    el("div.celula-atual", {}, nome, conteudo), porque, grade, el("div.pe-planilha", {}, guias, ocultas));

  function trocarLado(v) { corrigida = v; desenhar(true); }
  const naTela = () => dados.folhas[atual];

  async function mostrar({ antes, depois, mudancas, vazio = "Nenhuma célula desta ficha precisou de correção." }) {
    const visiveis = antes.guias.filter((g) => !g.oculta), folhas = [];
    for (const g of visiveis) {
      const la = await antes.ler(g, { ate: MAX_LINHAS + 1 }), outra = depois.guias.find((x) => x.parte === g.parte), ld = depois === antes ? la : await depois.ler(outra, { ate: MAX_LINHAS + 1 });
      const visual = await aparencia(antes, g), daGuia = mudancas.filter((m) => m.guia === g), links = [...visual.links.keys()].map((r) => numeroDaColuna(r.replace(/\d+$/, "")));
      let linhas = 0, colunas = Math.max(0, ...links, ...daGuia.map((m) => m.coluna));
      for (const [n, l] of la) l.forEach((c, i) => { if (c?.texto) { linhas = Math.max(linhas, n); colunas = Math.max(colunas, i + 1); } });
      folhas.push({ guia: g, antes: la, depois: ld, visual, linhas: Math.min(MAX_LINHAS, linhas + SOBRA), cortou: linhas > MAX_LINHAS, colunas: Math.min(MAX_COLUNAS, Math.max(colunas, 6)), mudancas: new Map(daGuia.map((m) => [chave(m.linha, m.coluna), m])), rolagem: [0, 0] });
    }
    const ordem = (m) => visiveis.indexOf(m.guia) * 1e9 + m.linha * 1e4 + m.coluna;
    barra.hidden = depois === antes && !mudancas.length;   // sem correção não há dois lados para comparar
    dados = { vazio, folhas, mudancas: mudancas.filter((m) => visiveis.includes(m.guia)).sort((a, b) => ordem(a) - ordem(b)) };
    refazerFormulas();
    corrigida = false; comOcultas = false; escolhida = null;
    atual = Math.max(0, folhas.findIndex((f) => f.mudancas.size));
    proxima.disabled = anterior.disabled = !dados.mudancas.length;
    desenhar(false);
    if (dados.mudancas.length) irPara(dados.mudancas[0]); else apontar(1, 1);
  }

  /** Número de letras e cópias de uma célula corrigida acompanham a correção, como no Excel. */
  function refazerFormulas() {
    const porNome = new Map(dados.folhas.map((f) => [f.guia.nome, f]));
    for (let volta = 0; volta < 2; volta++) for (const f of dados.folhas) for (const [n, linha] of f.depois) linha.forEach((c, i) => {
      if (!c?.conta || f.mudancas.has(chave(n, i + 1))) return;
      let mexeu = false;
      const novo = refazerConta(c.conta, (guia, coluna, l) => { const de = guia ? porNome.get(guia) : f, k = numeroDaColuna(coluna), lida = de?.depois.get(l)?.[k - 1]; mexeu ||= !!de?.mudancas.get(chave(l, k)) || !!lida?.refeita; return lida?.texto ?? ""; });
      if (novo !== null && mexeu) linha[i] = { ...c, texto: novo, refeita: true };
    });
  }

  function desenhar(manterLugar) {
    const f = naTela(), { visual } = f, linhas = corrigida ? f.depois : f.antes, lugar = manterLugar ? [grade.scrollLeft, grade.scrollTop] : f.rolagem;
    const comMudanca = new Set([...f.mudancas.values()].map((m) => m.coluna)), some = (c) => visual.oculta(c) && !comMudanca.has(c), quantas = Array.from({ length: f.colunas }, (_, i) => i + 1).filter(some).length;
    const colunas = Array.from({ length: f.colunas }, (_, i) => i + 1).filter((c) => comOcultas || !some(c)), fileiras = Array.from({ length: f.linhas }, (_, i) => i + 1).filter((l) => !visual.linhaOculta(l));
    const cobertas = new Set(), juntas = new Map();
    for (const m of visual.mesclas) {
      const cs = colunas.filter((c) => c >= m.c && c <= m.c2), ls = fileiras.filter((l) => l >= m.l && l <= m.l2);
      if (!cs.length || !ls.length) continue;
      for (const l of ls) for (const c of cs) cobertas.add(chave(l, c));
      cobertas.delete(chave(ls[0], cs[0]));
      juntas.set(chave(ls[0], cs[0]), { m, colSpan: cs.length, rowSpan: ls.length });
    }
    let x = MARGEM, y = TOPO;
    const presoX = new Map(), presoY = new Map();
    // parte congelada que tomaria a tela toda não ajuda: as colunas param antes da metade e as linhas só prendem se couberem
    for (const c of colunas) { if (c > visual.congelar.colunas || x + visual.largura(c) > grade.clientWidth / 2) break; presoX.set(c, x); x += visual.largura(c); }
    const alto = fileiras.filter((l) => l <= visual.congelar.linhas);
    if (alto.reduce((s, l) => s + visual.altura(l), y) < 260) for (const l of alto) { presoY.set(l, y); y += visual.altura(l); }
    f.preso = { x, y };
    const tabela = el("table", { style: { width: `${colunas.reduce((s, c) => s + visual.largura(c), MARGEM)}px` } }, el("colgroup", {}, el("col", { style: { width: `${MARGEM}px` } }), colunas.map((c) => el("col", { style: { width: `${visual.largura(c)}px` } }))),
      el("thead", {}, el("tr", {}, el("th.canto"), colunas.map((c) => el("th" + (presoX.has(c) ? ".preso" : ""), { scope: "col", style: presoX.has(c) ? { left: `${presoX.get(c)}px` } : {} }, letraDaColuna(c))))));
    const corpo = el("tbody");
    for (const l of fileiras) {
      const tr = el("tr" + (visual.altura(l) < 14 ? ".fina" : ""), { style: { height: `${visual.altura(l)}px` } }, el("th" + (presoY.has(l) ? ".preso" : ""), { scope: "row", style: presoY.has(l) ? { top: `${presoY.get(l)}px` } : {} }, visual.altura(l) < 14 ? "" : String(l))), linha = linhas.get(l) || [];
      for (const c of colunas) {
        const k = chave(l, c);
        if (cobertas.has(k)) continue;
        const junta = juntas.get(k), cel = junta ? linhas.get(junta.m.l)?.[junta.m.c - 1] : linha[c - 1], e = visual.estilo(cel?.estilo || 0), m = f.mudancas.get(k), link = visual.links.get(endereco(l, c)), td = document.createElement("td"), texto = visual.mostrar(cel);
        td.dataset.l = l; td.dataset.c = c;
        if (junta) { td.colSpan = junta.colSpan; td.rowSpan = junta.rowSpan; }
        if (e.fundo) td.style.backgroundColor = `#${e.fundo}`;
        if (e.cor) td.style.color = `#${e.cor}`;
        if (e.negrito) td.style.fontWeight = "650";
        if (e.tamanho && e.tamanho !== 11) td.style.fontSize = `${Math.round(Math.max(8, Math.min(e.tamanho, 24)) * 1.27)}px`;
        const h = e.h === "center" || e.h === "right" ? e.h : cel?.numero && !e.h ? "right" : "";
        if (h) td.style.textAlign = h;
        if (e.quebra) td.classList.add("quebra");
        else if (texto && !cel.numero && !h && !linha[c]?.texto && !visual.estilo(linha[c]?.estilo || 0).fundo) td.classList.add("vaza");
        if (presoX.has(c)) { td.classList.add("preso-x"); td.style.left = `${presoX.get(c)}px`; }
        if (presoY.has(l)) { td.classList.add("preso-y"); td.style.top = `${presoY.get(l)}px`; }
        if (m) td.classList.add(m.erro ? "conferir" : corrigida ? "corrigida" : "vai-mudar");
        if (link && dados.folhas.some((g) => g.guia.nome === link)) td.append(el("button", { type: "button", onclick: () => trocarGuia(dados.folhas.findIndex((g) => g.guia.nome === link)) }, texto)); else if (texto && visual.altura(l) >= 14) td.append(texto);
        tr.append(td);
      }
      corpo.append(tr);
    }
    tabela.append(corpo);
    grade.replaceChildren(tabela, ...(f.cortou ? [el("p.suave", {}, `Mostrando as primeiras ${MAX_LINHAS} linhas.`)] : []));
    [grade.scrollLeft, grade.scrollTop] = lugar;
    lado.forEach((b, i) => b.setAttribute("aria-pressed", String(!!i === corrigida)));
    guias.replaceChildren(...dados.folhas.map((g, i) => el("button", { type: "button", role: "tab", "aria-selected": String(i === atual), onclick: () => trocarGuia(i) }, g.guia.nome, g.mudancas.size ? el("b", { title: plural(g.mudancas.size, "célula marcada", "células marcadas") }, String(g.mudancas.size)) : null)));
    ocultas.hidden = !quantas; ocultas.textContent = comOcultas ? "Esconder colunas ocultas" : `Mostrar ${plural(quantas, "coluna oculta", "colunas ocultas")}`;
    if (escolhida?.folha === f) apontar(escolhida.l, escolhida.c);
  }

  function trocarGuia(i) {
    if (i === atual) return;
    naTela().rolagem = [grade.scrollLeft, grade.scrollTop];
    atual = i; comOcultas = false; escolhida = null; desenhar(false); apontar(1, 1);
    guias.children[i].scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  /** Marca a célula e conta o que ela tem e por que mudou. */
  function apontar(l, c) {
    const f = naTela(), m = f.mudancas.get(chave(l, c)) || null, cel = (corrigida ? f.depois : f.antes).get(l)?.[c - 1];
    grade.querySelector(".escolhida")?.classList.remove("escolhida");
    grade.querySelector(`td[data-l="${l}"][data-c="${c}"]`)?.classList.add("escolhida");
    escolhida = { folha: f, l, c, mudanca: m };
    nome.textContent = endereco(l, c);
    conteudo.textContent = cel?.conta ? `=${cel.conta}` : f.visual.mostrar(cel);
    const i = m ? dados.mudancas.indexOf(m) : -1;
    conta.textContent = i >= 0 ? `${i + 1} de ${dados.mudancas.length}` : plural(dados.mudancas.length, "célula marcada", "células marcadas");
    porque.className = `porque${m ? (m.erro ? " conferir" : " corrigida") : ""}`;
    porque.replaceChildren(...(m ? [el("div", {}, el("span", {}, "Antes"), el("p", {}, m.antes || "vazia")), el("div", {}, el("span", {}, m.erro ? "Situação" : "Depois"), el("p", {}, m.erro ? "Precisa conferir" : m.depois)), el("div", {}, el("span", {}, "Por quê"), el("ul", {}, m.notas.map((n) => el("li", {}, n))))]
      : [el("p", {}, dados.mudancas.length ? "Clique em uma célula colorida para ver o antes, o depois e o motivo." : dados.vazio)]));
  }

  function irPara(m) {
    const i = dados.folhas.findIndex((f) => f.guia === m.guia);
    if (i !== atual) trocarGuia(i);
    apontar(m.linha, m.coluna);
    const td = grade.querySelector(".escolhida"), { x, y } = naTela().preso;
    if (!td) return;
    const g = grade.getBoundingClientRect(), t = td.getBoundingClientRect(), preso = x;
    // só rola o que falta para a célula aparecer inteira, fora da parte congelada
    const dx = t.left < g.left + preso ? t.left - g.left - preso - 24 : t.right > g.right ? Math.min(t.right - g.right + 40, t.left - g.left - preso - 24) : 0, dy = t.top < g.top + y ? t.top - g.top - y - 8 : t.bottom > g.bottom - 16 ? t.bottom - g.bottom + 40 : 0;
    grade.scrollBy({ left: dx, top: dy, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  grade.addEventListener("click", (e) => { const td = e.target.closest("td"); if (td && !e.target.closest("button")) apontar(Number(td.dataset.l), Number(td.dataset.c)); });
  grade.addEventListener("keydown", (e) => {
    const passo = { ArrowUp: ["l", -1], ArrowDown: ["l", 1], ArrowLeft: ["c", -1], ArrowRight: ["c", 1] }[e.key];
    if (!passo || !escolhida || e.target.closest("button")) return;
    e.preventDefault();
    let { l, c } = escolhida;
    do { if (passo[0] === "l") l += passo[1]; else c += passo[1]; } while (l > 0 && c > 0 && l <= naTela().linhas && c <= naTela().colunas && !grade.querySelector(`td[data-l="${l}"][data-c="${c}"]`));
    if (grade.querySelector(`td[data-l="${l}"][data-c="${c}"]`)) { apontar(l, c); grade.querySelector(".escolhida").scrollIntoView({ block: "nearest", inline: "nearest" }); }
  });
  return { raiz, mostrar };
}
