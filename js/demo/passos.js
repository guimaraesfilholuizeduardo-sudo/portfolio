// Passo a passo de uma descrição, feito com a mesma regra do programa (nucleo/descricoes.js): cada passo liga uma parte dela.
//   passosDe(texto, "longa" | "curta" | "ecommerce") -> { limite, passos: [{ id, texto, sai }] }   o primeiro é como chegou
//   casarLetras(antes, depois) -> para cada letra de "depois", a posição dela em "antes" (ou -1 se é nova)
import { MotorDescricao, LISTA_PROIBIDOS, semAcento } from "../../programas/easy-sku/js/nucleo/descricoes.js";
import { MARCAS_DE_EXEMPLO } from "../../programas/easy-sku/js/exemplos/listas.js";

export const LIMITES = { longa: 70, curta: 40, ecommerce: null };
const SEM_LIMITE = 9999, proibidos = new Set(LISTA_PROIBIDOS);
const motor = (opcoes) => new MotorDescricao({ limite: SEM_LIMITE, modo: "maiusculas", abrevia: false, marcas: MARCAS_DE_EXEMPLO, ...opcoes });
const limpaEspacos = (t) => t.replace(/\s+/g, " ").trim();

export const motores = {
  longa: motor({ limite: LIMITES.longa, abrevia: true }),
  curta: motor({ limite: LIMITES.curta, abrevia: true }),
  ecommerce: motor({ modo: "titulo" }),
};
const semMarca = motor({ marcas: [] }), marcaNoFim = motor({}), iniciais = motor({ modo: "titulo", marcas: [], medidaMinuscula: false }), medidas = motor({ modo: "titulo", marcas: [] });

export const eProibido = (letra) => proibidos.has(letra);

export function passosDe(texto, tipo) {
  const chegou = limpaEspacos(texto), final = motores[tipo].linha(texto), lista = [{ id: "chegou", texto: chegou }];
  const passo = (id, t) => { if (t !== lista.at(-1).texto) lista.push({ id, texto: t }); };
  if (tipo === "ecommerce") {
    passo("iniciais", iniciais.linha(texto).texto);
    passo("medidas", medidas.linha(texto).texto);
  } else {
    passo("proibidos", limpaEspacos([...chegou].map((l) => (eProibido(l) ? " " : l)).join("")));
    passo("maiusculas", semMarca.linha(texto).texto);
    passo("marca", marcaNoFim.linha(texto).texto);
  }
  passo(tipo === "ecommerce" ? "marca" : "limite", final.texto);
  return { limite: LIMITES[tipo], passos: lista, marca: final.marca };
}

const igual = (t) => semAcento(t).toUpperCase();

/** Maior sequência em comum, sem olhar acento nem maiúscula. O que sobrou dos dois lados e é igual foi só mudado de lugar. */
export function casarLetras(antes, depois) {
  const a = [...antes].map(igual), b = [...depois].map(igual), n = a.length, m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const de = new Array(m).fill(-1), livre = new Array(n).fill(true);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (a[i] === b[j]) { de[j] = i; livre[i] = false; i++; j++; } else if (t[i + 1][j] >= t[i][j + 1]) i++; else j++;
  }
  for (let j = 0; j < m;) {
    if (de[j] >= 0) { j++; continue; }
    let fim = j; while (fim < m && de[fim] < 0) fim++;
    // procura o pedaço que falta entre as letras que saíram, do maior para o menor
    let achou = false;
    for (let tam = fim - j; tam > 0 && !achou; tam--) for (let i = 0; i + tam <= n && !achou; i++) {
      let ok = true;
      for (let k = 0; k < tam && ok; k++) ok = livre[i + k] && a[i + k] === b[j + k];
      if (ok) { for (let k = 0; k < tam; k++) { de[j + k] = i + k; livre[i + k] = false; } j += tam; achou = true; }
    }
    if (!achou) j++;
  }
  return de;
}
