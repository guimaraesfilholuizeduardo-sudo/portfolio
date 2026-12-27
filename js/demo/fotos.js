// Demonstração do WESTSUP: quatro fotos passam pelos ajustes da ferramenta Fotos e Vistas.
// As imagens foram feitas pela própria ferramenta: a original, o produto recortado e a foto pronta. "caixa" é onde o produto está na original,
// "final" é onde ele fica na pronta (frações da imagem), e "cores" é o que a conferência leu.
import { el } from "../../programas/easy-sku/js/ui/dom.js";
import { criarTocador } from "./tocador.js";

const FOTOS = [
  { arquivo: "CAD-1236_1", alt: "Cadeira de madeira com assento preto", w: 720, h: 720, caixa: [0.2403, 0.0431, 0.8069, 0.9278], final: [0.2252, 0.1545, 0.7748, 0.8446], cor: "Marrom", achou: "Marrom 36%", tom: "#72493f", confere: true },
  { arquivo: "VAS-0415_1", alt: "Vaso azul", w: 511, h: 720, caixa: [0.2348, 0.125, 0.7397, 0.8653], final: [0.292, 0.1554, 0.7069, 0.8446], cor: "Azul", achou: "Jeans 74%", tom: "#106592", confere: true },
  { arquivo: "CAD-1220_1", alt: "Cadeira de madeira com encosto em X e assento de palha", w: 720, h: 720, caixa: [0.2264, 0.0528, 0.7681, 0.9375], final: [0.2381, 0.1545, 0.7619, 0.8446], cor: "Verde", achou: "Chocolate 38%", tom: "#40251a", confere: false },
  { arquivo: "CAD-1105_1", alt: "Cadeira de braços escura com encosto de palha", w: 623, h: 720, caixa: [0.2665, 0.1903, 0.7271, 0.8264], final: [0.2328, 0.1545, 0.7672, 0.8446], cor: "Grafite", achou: "Grafite 53%", tom: "#40403c", confere: true },
];
const PRONTA = [928, 1152], ETAPAS = [
  { nome: "Como chegava", dura: 3800, texto: "As fotos vinham com fundo, em tamanhos diferentes e com o produto fora do centro." },
  { nome: "Recorta o produto", dura: 4000, texto: "O programa acha o produto e separa do fundo." },
  { nome: "Fundo branco", dura: 3200, texto: "O que era fundo vira branco." },
  { nome: "Mesmo tamanho", dura: 3600, texto: `Todas passam para ${PRONTA[0]} × ${PRONTA[1]} pixels.` },
  { nome: "Produto no centro", dura: 3800, texto: "O produto vai para o meio do quadro, com a mesma folga em volta." },
  { nome: "Confere a cor", dura: 5200, texto: "A cor da foto é comparada com a da planilha. Na terceira a planilha diz verde, e a foto mostra outra cor. O programa avisa." },
];
const pct = (n) => `${(n * 100).toFixed(3)}%`;

export function demoFotos() {
  const escala = 1 / 720, razao = PRONTA[0] / PRONTA[1];   // a foto de 720 de largura ocupa a largura do quadro
  const quadros = FOTOS.map((f) => {
    const pasta = `midia/fotos/${f.arquivo}`, figura = el("div.quadro-foto", { role: "img", "aria-label": f.alt });
    const lw = f.w * escala, lh = f.h * escala * razao, antes = { left: (1 - lw) / 2, top: (1 - lh) / 2, width: lw, height: lh };
    // o produto recortado, do lugar que tinha até o lugar que ele ocupa na foto pronta
    const W = (f.final[2] - f.final[0]) / (f.caixa[2] - f.caixa[0]), H = (f.final[3] - f.final[1]) / (f.caixa[3] - f.caixa[1]), depois = { left: f.final[0] - f.caixa[0] * W, top: f.final[1] - f.caixa[1] * H, width: W, height: H };
    const papel = el("div.papel"), original = el("img.original", { src: `${pasta}-orig.webp`, alt: "" }), recorte = el("img.recorte", { src: `${pasta}-rec.webp`, alt: "" }), pronta = el("img.pronta", { src: `${pasta}-fin.webp`, alt: "" });
    const por = (no, c) => { for (const k in c) no.style[k] = pct(c[k]); };
    por(original, antes);
    figura.append(papel, original, el("span.xadrez"), recorte, pronta, el("i.mira"));
    por(figura.children[2], antes);
    const medida = el("span.medida"), veredito = el("dl.cor", {}, el("div", {}, el("dt", {}, "Planilha"), el("dd", {}, f.cor)), el("div.lida", {}, el("dt", {}, "Foto"), el("dd", {}, el("i", { style: { background: f.tom } }), f.achou)), el(`p.${f.confere ? "ok" : "erro"}`, {}, f.confere ? "Confere" : "Não bate"));
    return { no: el("div.foto", {}, figura, medida, veredito), ajustar(i) {
      por(papel, i >= 3 ? { left: 0, top: 0, width: 1, height: 1 } : antes);
      por(recorte, i >= 4 ? depois : antes);
      medida.textContent = i >= 3 ? `${PRONTA[0]} × ${PRONTA[1]}` : `${f.w} × ${f.h}`;
    } };
  });
  const palco = el("div.palco.fotos", {}, el("div.bancada", {}, quadros.map((q) => q.no)));
  return criarTocador({ nome: "Fotos e Vistas", etapas: ETAPAS, palco, mostrar(i, { animar }) { palco.classList.toggle("parado", !animar); palco.dataset.etapa = i; quadros.forEach((q) => q.ajustar(i)); } }).raiz;
}
