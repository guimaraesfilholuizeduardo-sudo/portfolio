// Guarda dados neste navegador (IndexedDB): configurações, listas, histórico, macros e as pastas e arquivos escolhidos.
// Se o navegador não deixar (janela anônima, por exemplo), tudo continua funcionando até a página ser fechada.
const memoria = new Map();
let banco = null;
export let soNaMemoria = false;

function abrir() {
  banco ??= new Promise((ok, erro) => {
    const p = indexedDB.open("easysku", 1);
    p.onupgradeneeded = () => p.result.createObjectStore("dados");
    p.onsuccess = () => ok(p.result);
    p.onerror = p.onblocked = () => erro(p.error);
  }).catch(() => { soNaMemoria = true; return null; });
  return banco;
}

async function pedir(modo, acao) {
  const db = await abrir();
  if (!db) return undefined;
  return new Promise((ok, erro) => {
    const t = db.transaction("dados", modo), p = acao(t.objectStore("dados"));
    t.oncomplete = () => ok(p.result);
    t.onerror = t.onabort = () => erro(new Error("o navegador não conseguiu guardar os dados. Libere espaço ou exporte um backup em Configurações"));
  });
}

export async function ler(chave, padrao = null) {
  const v = memoria.has(chave) ? memoria.get(chave) : await pedir("readonly", (d) => d.get(chave)).catch(() => undefined);
  return v === undefined ? padrao : v;
}
export async function gravar(chave, valor) {
  await abrir();
  if (soNaMemoria) memoria.set(chave, valor); else await pedir("readwrite", (d) => d.put(valor, chave));
}
export async function apagar(chave) { memoria.delete(chave); await pedir("readwrite", (d) => d.delete(chave)); }
export async function apagarTudo() { memoria.clear(); await pedir("readwrite", (d) => d.clear()); }

/** Pede ao navegador para não apagar os dados sozinho. Ele pode recusar. */
export const protegerDados = async () => !!(await navigator.storage?.persist?.().catch(() => false));
export const dadosProtegidos = async () => !!(await navigator.storage?.persisted?.().catch(() => false));
