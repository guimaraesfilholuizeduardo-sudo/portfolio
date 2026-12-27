// Leitura de XML por expressões regulares: basta para as partes do .xlsx e do .docx, funciona também fora do navegador
// (nos testes) e deixa trocar um pedaço sem mexer no resto do arquivo.
const NOMES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export const desfazer = (t) => t.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (tudo, h, d, n) => (h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(Number(d)) : NOMES[n] ?? tudo));
/** Texto pronto para entrar no XML; caracteres de controle não são aceitos nele. */
/** Tira os caracteres de controle e os pedaços de caractere, que não podem ser gravados em XML. */
export const semControle = (t) => String(t).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]|\p{Cs}/gu, "");
export const escapar = (t) => semControle(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const escaparAtributo = (t) => escapar(t).replace(/"/g, "&quot;");

export function atributos(texto) {
  const saida = {};
  for (const m of texto.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) saida[m[1]] = desfazer(m[2] ?? m[3]);
  return saida;
}

const guardadas = new Map();
/** Todos os <nome ...>...</nome>, com ou sem prefixo: [{ atributos, dentro, inicio, fim }]. Não serve para elementos dentro de outros iguais. */
export function* elementos(xml, nome) {
  if (!guardadas.has(nome)) guardadas.set(nome, `<((?:[\\w.-]+:)?${nome})(?=[\\s/>])((?:[^>"']|"[^"]*"|'[^']*')*?)(?:/>|>([\\s\\S]*?)</\\1\\s*>)`);
  for (const m of xml.matchAll(new RegExp(guardadas.get(nome), "g"))) {
    yield { get atributos() { return atributos(m[2]); }, dentro: m[3] ?? "", inicio: m.index, fim: m.index + m[0].length };
  }
}
export const elemento = (xml, nome) => elementos(xml, nome).next().value;

/** CDATA vira texto comum e comentários saem, para as buscas não se confundirem. */
export const simplificar = (xml) => (xml.includes("<!") ? xml.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, t) => escapar(t)) : xml);

/** Relações de uma parte do pacote: Map(id -> { alvo, tipo }), com o caminho completo do alvo. */
export async function relacoes(zip, parte) {
  const corte = parte.lastIndexOf("/") + 1, pasta = parte.slice(0, corte), nome = `${pasta}_rels/${parte.slice(corte)}.rels`, saida = new Map();
  if (!zip.tem(nome)) return saida;
  for (const e of elementos(simplificar(await zip.texto(nome)), "Relationship")) {
    const { Id, Type = "", Target = "", TargetMode } = e.atributos, partes = [];
    if (TargetMode !== "External") for (const p of (Target.startsWith("/") ? Target.slice(1) : pasta + Target).split("/")) { if (p === "..") partes.pop(); else if (p && p !== ".") partes.push(p); }
    saida.set(Id, { alvo: TargetMode === "External" ? Target : partes.join("/"), tipo: Type.split("/").pop() });
  }
  return saida;
}
