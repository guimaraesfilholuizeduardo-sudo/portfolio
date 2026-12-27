// O programa pode abrir sozinho ou dentro da página do portfólio (js/programas.js). Lá dentro, baixar arquivo e voltar são pedidos à página.
export const naMoldura = typeof window !== "undefined" && window.parent !== window;
export const pedir = (pedido) => window.parent.postMessage(pedido, "*");

/** Pede para a página baixar o arquivo. Devolve true quando ele foi baixado e false quando a pessoa recusou ou a página não consegue. */
const esperando = new Map();   // número do pedido -> quem espera a resposta
let ultimo = 0;
export function pedirParaBaixar(blob, nome) {
  if (!ultimo) addEventListener("message", (e) => {
    if (e.source !== window.parent || typeof e.data?.baixou !== "boolean") return;
    esperando.get(e.data.numero)?.(e.data.baixou); esperando.delete(e.data.numero);
  });
  return new Promise((ok) => { esperando.set(++ultimo, ok); pedir({ baixar: blob, nome, numero: ultimo }); });
}

/** aoAbrir(id): a página pediu uma ferramenta, já com o exemplo. Avisa a página que o programa está pronto. */
export function ligarMoldura(aoAbrir) {
  if (!naMoldura) return;
  addEventListener("message", (e) => { if (e.source === window.parent && typeof e.data?.abrir === "string") aoAbrir(e.data.abrir); });
  document.querySelector(".menu .logo").addEventListener("click", (e) => { e.preventDefault(); pedir({ voltar: true }); });
  pedir({ pronto: true });
}
