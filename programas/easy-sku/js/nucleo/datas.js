// Datas no horário do computador, no formato AAAA-MM-DD usado no histórico.
const dois = (n) => String(n).padStart(2, "0");
export const iso = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
/** "AAAA-MM-DD" -> data em UTC (só o dia importa) ou null. */
export function lerDia(texto) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(texto || "");
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
}
export const somarDias = (texto, n) => new Date(lerDia(texto).getTime() + n * 86400000).toISOString().slice(0, 10);
/** Quantos dias inteiros se passaram desde o dia "de". */
export const diasEntre = (de, ate) => Math.round((lerDia(ate) - lerDia(de)) / 86400000);
export const ddmm = (texto) => { const d = lerDia(texto); return d ? `${dois(d.getUTCDate())}/${dois(d.getUTCMonth() + 1)}` : ""; };
export const ddmmaaaa = (texto) => { const d = lerDia(texto); return d ? `${ddmm(texto)}/${d.getUTCFullYear()}` : texto; };
export const dataHora = (d = new Date(), segundos = false) => `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} ${hora(d, segundos)}`;
export const hora = (d = new Date(), segundos = true) => `${dois(d.getHours())}:${dois(d.getMinutes())}${segundos ? `:${dois(d.getSeconds())}` : ""}`;
export const carimbo = (d = new Date()) => `${iso(d).replaceAll("-", "")}_${hora(d).replaceAll(":", "")}`;
