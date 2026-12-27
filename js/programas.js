// Os programas inteiros, cada um em sua moldura. Moram em programas/ e continuam abrindo sozinhos, fora do portfólio.
//   #programa-easy-sku          abre o programa            #programa-easy-sku-ncm    abre já na ferramenta, com o exemplo
import { el } from "../programas/easy-sku/js/ui/dom.js";
import { criarZip } from "../programas/westsup/js/nucleo/zip.js";

const molduras = new Map();   // nome -> { quadro, pronto, pedido }

/** "#programa-westsup-fotos" vira { nome: "westsup", ferramenta: "fotos" }; outro endereço devolve null. */
export function lerEndereco(hash) {
  const m = /^#programa-(easy-sku|westsup)(?:-([a-z0-9-]+))?$/.exec(hash);
  return m && { nome: m[1], ferramenta: m[2] || "" };
}

/** Põe o programa na vista. Ele fica aberto ao sair, então a pessoa volta e acha tudo como deixou. */
export function abrirPrograma({ nome, ferramenta }, vista) {
  let m = molduras.get(nome);
  if (!m) {
    m = { quadro: el("iframe", { title: vista.dataset.titulo, allow: "clipboard-read; clipboard-write; fullscreen" }), pronto: false, pedido: "" };
    molduras.set(nome, m);
    m.quadro.src = `programas/${nome}/programa.html`;
    vista.append(m.quadro);
  }
  m.pedido = ferramenta;
  if (m.pronto) entregar(m);
}
function entregar(m) {
  if (m.pedido) m.quadro.contentWindow.postMessage({ abrir: m.pedido }, "*");
  m.pedido = "";
  m.quadro.focus({ preventScroll: true });
}

// ---------------- o que os programas pedem para a página ----------------
addEventListener("message", (e) => {
  const m = [...molduras.values()].find((x) => x.quadro.contentWindow === e.source);
  if (!m || !e.data) return;
  if (e.data.pronto) { m.pronto = true; entregar(m); }
  if (e.data.voltar) location.hash = [...molduras].find(([, x]) => x === m)[0];
  if (e.data.baixar instanceof Blob) guardar(e.data.baixar, String(e.data.nome)).then((baixou) => e.source.postMessage({ baixou, numero: e.data.numero }, "*"));
});

// Em um site comum o navegador baixa direto. Na prévia do Claude, quem salva é o visualizador, e ele pergunta antes.
const visualizador = globalThis.claude?.use ? claude.use("downloads").catch(() => null) : null;
/** Devolve true quando o arquivo foi baixado. O programa espera a resposta antes de dizer que baixou. */
async function guardar(blob, nome) {
  const salvar = await visualizador;
  if (!visualizador) {
    const url = URL.createObjectURL(blob), a = el("a", { href: url, download: nome });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return true;
  }
  if (!salvar) { avisar("Aqui não dá para baixar arquivos. As planilhas de exemplo abrem na própria página."); return false; }
  try {
    try { await salvar.save({ filename: nome, data: blob }); }
    catch (e) {   // tipo de arquivo que o visualizador não aceita, como .xlsm: vai dentro de um .zip
      if (e?.code !== "rejected_extension") throw e;
      await salvar.save({ filename: `${nome}.zip`, data: await criarZip([{ nome, dados: blob }]) });
    }
    return true;
  } catch (e) { if (e?.code !== "declined") console.warn("Download não feito:", e?.code, e?.message); avisar(`${nome} não foi baixado.`); return false; }
}
let faixa = null;
function avisar(texto) {
  faixa?.remove();
  faixa = el("p.recado", { role: "status" }, texto);
  document.body.append(faixa);
  const esta = faixa; setTimeout(() => esta.remove(), 6000);
}
