// Gráficos em SVG, montados como texto: servem à tela e ao painel HTML exportado.
//   colunas({ itens: [{ rotulo, sub, valor, dica, previsto }], unidade, titulo, largura, altura })   uma série, eixo a partir de zero;
//                                                                                          previsto desenha um contorno pontilhado acima da coluna
//   barras({ itens, unidade, titulo, largura })                                            deitadas, para nomes longos
import { escapar, escaparAtributo } from "../nucleo/xml.js";

function divisoes(maior) {
  const cru = Math.max(maior, 1) / 4, base = 10 ** Math.floor(Math.log10(cru));
  const passo = Math.max(1, [1, 2, 5, 10].map((m) => m * base).find((v) => v >= cru));
  return Array.from({ length: Math.ceil(Math.max(maior, 1) / passo) + 1 }, (_, i) => i * passo);
}
const abrir = (l, a, titulo, itens, unidade) => `<svg class="grafico" viewBox="0 0 ${l} ${a}" width="${l}" height="${a}" role="img" aria-label="${escaparAtributo(`${titulo}: ${itens.map((i) => `${i.rotulo} ${i.valor}`).join(", ")} ${unidade}`)}">`;
const dica = (i, unidade) => escaparAtributo(i.dica || `${i.rotulo}${i.sub ? ` a ${i.sub}` : ""}: ${i.valor} ${unidade}`);
/** Barra com 4px de curva só na ponta do valor. */
const coluna = (x, y, l, a) => { const r = Math.min(4, a, l / 2); return `M${x} ${y + a}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + l - r}Q${x + l} ${y} ${x + l} ${y + r}V${y + a}Z`; };
const faixa = (x, y, l, a) => { const r = Math.min(4, l, a / 2); return `M${x} ${y}H${x + l - r}Q${x + l} ${y} ${x + l} ${y + r}V${y + a - r}Q${x + l} ${y + a} ${x + l - r} ${y + a}H${x}Z`; };
const arr = (n) => Math.round(n * 10) / 10;

export function colunas({ itens, unidade = "", titulo = "", largura = 720, altura = 260 }) {
  const marcas = divisoes(Math.max(...itens.map((i) => Math.max(i.valor, i.previsto || 0)))), teto = marcas.at(-1);
  const esq = 14 + String(teto).length * 8, dir = largura - 8, topo = 24, temSub = itens.some((i) => i.sub), base = altura - (temSub ? 40 : 26);
  const vao = (dir - esq) / itens.length, l = arr(Math.min(46, Math.max(2, vao - Math.max(2, vao * 0.35)))), y = (v) => arr(base - (base - topo) * (v / teto));
  const maior = Math.max(...itens.map((i) => i.valor)), pico = itens.findIndex((i) => i.valor === maior), unico = itens.filter((i) => i.valor === maior).length === 1;
  const cadaRotulo = Math.max(1, Math.ceil(36 / vao)), todos = vao >= 26;
  return abrir(largura, altura, titulo, itens, unidade) +
    marcas.map((m) => `<line class="${m ? "linha" : "chao"}" x1="${esq}" x2="${dir}" y1="${y(m)}" y2="${y(m)}"/><text class="eixo" x="${esq - 8}" y="${y(m) + 4}" text-anchor="end">${m}</text>`).join("") +
    itens.map((i, k) => {
      const cx = arr(esq + vao * (k + 0.5)), alto = base - y(i.valor), destaque = k === pico && maior > 0;
      return `<g class="ponto${destaque && unico ? " pico" : ""}" data-dica="${dica(i, unidade)}"><rect class="alvo" x="${arr(esq + vao * k)}" y="${topo}" width="${arr(vao)}" height="${altura - topo}"/>` +
        (i.previsto > i.valor ? `<path class="previsto" d="${coluna(arr(cx - l / 2 + 0.75), y(i.previsto), arr(l - 1.5), arr(base - y(i.previsto)))}"/>${y(i.valor) - y(i.previsto) > 20 ? `<text class="eixo" x="${cx}" y="${y(i.previsto) - 7}" text-anchor="middle">${i.previsto}</text>` : ""}` : "") +
        (alto > 0 ? `<path class="barra" d="${coluna(arr(cx - l / 2), y(i.valor), l, arr(alto))}"/>` : "") +
        (todos || destaque ? `<text class="valor" x="${cx}" y="${y(i.valor) - 7}" text-anchor="middle">${i.valor}</text>` : "") +
        ((k % cadaRotulo) === 0 ? `<text class="rotulo" x="${cx}" y="${base + 17}" text-anchor="middle">${escapar(i.rotulo)}</text>${i.sub ? `<text class="eixo" x="${cx}" y="${base + 32}" text-anchor="middle">${escapar(i.sub)}</text>` : ""}` : "") + "</g>";
    }).join("") + "</svg>";
}

export function barras({ itens, unidade = "", titulo = "", largura = 520 }) {
  const alto = 30, maior = Math.max(1, ...itens.map((i) => i.valor)), esq = Math.min(largura * 0.38, 12 + Math.max(...itens.map((i) => i.rotulo.length)) * 7.4), dir = largura - 12 - String(maior).length * 9;
  const cabe = Math.max(4, Math.floor((esq - 12) / 7.4)), altura = itens.length * alto + 4;
  return abrir(largura, altura, titulo, itens, unidade) + `<line class="chao" x1="${arr(esq)}" x2="${arr(esq)}" y1="0" y2="${altura}"/>` + itens.map((i, k) => {
    const w = arr((dir - esq) * (i.valor / maior)), y = k * alto + 4, nome = i.rotulo.length > cabe ? `${i.rotulo.slice(0, cabe - 1)}…` : i.rotulo;
    return `<g class="ponto" data-dica="${dica(i, unidade)}"><rect class="alvo" x="0" y="${k * alto}" width="${largura}" height="${alto}"/><text class="rotulo" x="${arr(esq - 8)}" y="${y + 15}" text-anchor="end">${escapar(nome)}</text>` +
      `${w > 0 ? `<path class="barra" d="${faixa(arr(esq), y, w, alto - 8)}"/>` : ""}<text class="valor" x="${arr(esq + w + 6)}" y="${y + 15}">${i.valor}</text></g>`;
  }).join("") + "</svg>";
}

/** Dica que acompanha o mouse sobre qualquer gráfico dentro de "raiz". Também é usada no painel exportado. */
export function ligarDicas(raiz) {
  const doc = raiz.ownerDocument || raiz, balao = doc.createElement("div");
  balao.className = "dica-grafico"; balao.hidden = true;
  doc.body.append(balao);
  raiz.addEventListener("pointermove", (e) => {
    const alvo = e.target.closest?.("[data-dica]");
    balao.hidden = !alvo;
    if (!alvo) return;
    balao.textContent = alvo.dataset.dica;
    const x = Math.min(e.clientX + 14, doc.documentElement.clientWidth - balao.offsetWidth - 8);
    balao.style.left = `${Math.max(8, x)}px`; balao.style.top = `${Math.max(8, e.clientY - balao.offsetHeight - 12)}px`;
  });
  raiz.addEventListener("pointerleave", () => { balao.hidden = true; });
}
