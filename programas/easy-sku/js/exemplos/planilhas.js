// Planilha de códigos livres e histórico de exemplo, montados na hora com dados inventados. A ficha de produto fica em ficha.js.
import { criarXlsx } from "../nucleo/xlsx.js";
import { iso, lerDia, somarDias } from "../nucleo/datas.js";

const CABECA = { negrito: true, fundo: "DCE2EC" };

const PESSOAS = ["Marina", "Otávio", "Lia", "Rafael"], PROCESSOS = ["48210", "48233", "48257", "48291", "48305", "48340", "48352", "48377", "48401"];
const VEZ = [0, 1, 0, 2, 3, 0, 1, 2, 1, 0], PESO = [2, 9, 11, 10, 12, 8, 3], SEMANAS = [64, 88, 79, 118, 97, 134, 121, 143];   // quem cadastra, peso de cada dia (de domingo a sábado) e total das semanas fechadas

/** Oito semanas fechadas e uma em andamento, sempre em volta do dia de hoje. */
export function historicoDeExemplo(hoje = new Date()) {
  const dia = iso(hoje), arquivo = [], todos = [];
  let sku = 700200;
  /** Datas de "quantos" cadastros em "n" dias, mais nos dias úteis do que no fim de semana. */
  const datas = (start, quantos, n) => {
    const ds = Array.from({ length: n }, (_, i) => somarDias(start, i)), pesos = ds.map((d) => PESO[lerDia(d).getUTCDay()]), soma = pesos.reduce((a, b) => a + b, 0);
    let ate = 0;
    const fins = pesos.map((p) => Math.round(((ate += p) / soma) * quantos));
    return Array.from({ length: quantos }, (_, i) => ds[fins.findIndex((f) => i < f)]);
  };
  const semana = (numero, start, dias) => ({ cycle_num: numero, start, entries: dias.map((_, i) => {
    const e = { date: dias[i], sku: String(sku++), resp: PESSOAS[VEZ[(i + numero) % VEZ.length]], proc: PROCESSOS[(Math.floor(i / 9) + numero) % PROCESSOS.length] };
    todos.push(e);
    return e;
  }) });
  SEMANAS.forEach((n, i) => { const start = somarDias(dia, -4 - 7 * (SEMANAS.length - i)); arquivo.push({ ...semana(i + 1, start, datas(start, n, 7)), end: somarDias(start, 6) }); });
  const comeco = somarDias(dia, -4), ativo = semana(SEMANAS.length + 1, comeco, datas(comeco, 96, 5)), hojeCedo = todos.filter((e) => e.date !== dia).map((e) => e.sku);
  return { ativo: { ...ativo, baseline: arquivo.flatMap((c) => c.entries.map((e) => e.sku)) }, arquivo, foto: { date: dia, baseline: hojeCedo }, todos };
}

export async function livresDeExemplo(hoje = new Date()) {
  const { todos } = historicoDeExemplo(hoje), amarela = { fundo: "FFFF00" };
  const linhas = [["CÓDIGO", "PROCESSO", "RESPONSÁVEL"].map((v) => ({ v, e: CABECA })), ...todos.map((e) => [{ v: Number(e.sku), e: amarela }, Number(e.proc), e.resp])];
  for (let i = 0; i < 160; i++) linhas.push([700200 + todos.length + i]);
  return criarXlsx([{ nome: "Códigos livres", linhas, larguras: [14, 14, 22], congelar: "A2" }]);
}
