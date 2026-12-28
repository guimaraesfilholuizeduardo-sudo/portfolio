// Põe o exemplo dentro da ferramenta usando os campos e botões dela, como a pessoa faria.
import { el } from "../ui/dom.js";
import { Pasta, emprestarPasta } from "../nucleo/arquivos.js";

export const baixar = async (nome) => {
  const r = await fetch(`midia/exemplos/${nome}`);
  if (!r.ok) throw new Error(`a foto ${nome} não carregou`);
  return r.blob();
};

/** O campo guarda qual era o exemplo: o que a pessoa colar depois entra no lugar dele (ui/caixa_texto.js). */
export const preencher = (caixa, texto) => { caixa.value = texto; caixa.exemplo = caixa.value; caixa.dispatchEvent(new Event("input", { bubbles: true })); };
export const clicar = (raiz, texto) => [...raiz.querySelectorAll("button")].find((b) => b.textContent.startsWith(texto)).click();
export const gerarNaTela = (raiz) => raiz.querySelector(".btn.primario").click();

/** O primeiro dado da pessoa (texto, pasta ou arquivo) tira o exemplo desta parte da ferramenta, com os botões de limpar
 * dela, para os dois não se misturarem. data-mexida diz que a pessoa já usou esta parte.
 * Enquanto o exemplo não chega, o botão que roda a ferramenta espera. Devolve a função que solta o botão. */
export function vigiarExemplo(parte) {
  const parar = new AbortController(), aVista = () => parte.offsetParent;
  const botoes = [...parte.querySelectorAll(".btn.primario")], espera = el("span.espera-exemplo", { role: "status" }, "Carregando o exemplo…");
  botoes.forEach((b) => { b.inert = true; });   // inert segura só a pessoa: o clique do próprio exemplo passa
  botoes.at(-1)?.after(espera);
  const soltar = () => { espera.remove(); botoes.forEach((b) => { b.inert = false; }); };
  const mexer = () => { parte.dataset.mexida = "sim"; soltar(); };
  const largar = () => {
    if (!aVista()) return;
    parar.abort();
    mexer();
    if (parte.dataset.exemplo) for (const b of parte.querySelectorAll("button")) if (/^Limpar( campos| colunas?| lista| vitrine)?$/.test(b.textContent)) b.click();
  };
  const ouvir = (evento, fazer) => document.addEventListener(evento, fazer, { capture: true, signal: parar.signal });   // antes de a ferramenta receber
  ouvir("dado-proprio", largar);
  ouvir("change", (e) => { if (e.target.type === "file") largar(); });
  ouvir("drop", (e) => { if (e.dataTransfer?.files.length) largar(); });
  ouvir("paste", (e) => { if (e.clipboardData?.files.length) largar(); });
  parte.addEventListener("input", (e) => { if (e.inputType) mexer(); });   // só quem digita ou cola tem inputType
  return soltar;
}

/** Escolhe nos botões "Selecionar" as pastas do exemplo. fotos: [["pasta/nome.jpg", arquivo do acervo]].
 * Devolve false, sem mexer em nada, se a pessoa já começou a usar a ferramenta enquanto as fotos carregavam. */
export async function escolherFotos(raiz, fotos) {
  const arquivos = await Promise.all(fotos.map(async ([caminho, arquivo]) =>
    Object.defineProperty(new File([await baixar(arquivo)], caminho.split("/").pop(), { type: "image/jpeg" }), "webkitRelativePath", { value: caminho })));
  if (raiz.dataset.mexida) return false;
  const pastaDe = (f) => f.webkitRelativePath.split("/")[0];
  const botoes = [...raiz.querySelectorAll("button")].filter((b) => b.textContent.startsWith("Selecionar"));
  [...new Set(arquivos.map(pastaDe))].sort().forEach((nome, i) => {
    emprestarPasta(new Pasta({ nome, arquivos: arquivos.filter((f) => pastaDe(f) === nome) }));
    botoes[i].click();
  });
  await new Promise((ok) => setTimeout(ok));   // a ferramenta guarda a pasta logo depois do clique
  return true;
}
