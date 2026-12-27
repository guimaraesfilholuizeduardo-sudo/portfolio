// NCM e CEST: deixa só os dígitos, confere a quantidade e põe os pontos no lugar.
export const REGRAS = {
  NCM: { digitos: 8, formato: "XXXX.XX.XX", pontos: [4, 6] },
  CEST: { digitos: 7, formato: "XX.XXX.XX", pontos: [2, 5] },
};
export const POUCOS = "!! DIGITOS INSUFICIENTES", MUITOS = "!! DIGITOS EM EXCESSO";

/** { texto: código pronto ou aviso, tipo: "ok" | "erro" | "vazio" } */
export function formatarCodigo(texto, tipo) {
  const { digitos, pontos: [a, b] } = REGRAS[tipo];
  const n = texto.replace(/\P{Nd}/gu, "");
  if (!n) return { texto: "", tipo: "vazio" };
  if (n.length !== digitos) return { texto: `${n.length < digitos ? POUCOS : MUITOS}  [${n}]`, tipo: "erro" };
  return { texto: `${n.slice(0, a)}.${n.slice(a, b)}.${n.slice(b)}`, tipo: "ok" };
}
