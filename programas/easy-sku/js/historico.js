// Histórico de cadastros por semana, usado pelo Cods Livres e pela tela inicial.
// No modo de exemplo nada é gravado: o histórico verdadeiro fica guardado como estava.
import { Ciclos } from "./nucleo/ciclos.js";
import { ler, gravar } from "./nucleo/guardado.js";
import { historicoDeExemplo } from "./exemplos/planilhas.js";

export let ciclos = new Ciclos();
export let exemplo = false;
const ouvintes = new Set();
export const aoMudarHistorico = (f) => { ouvintes.add(f); };
const avisar = () => { for (const f of ouvintes) f(); };

export async function carregarHistorico() { ciclos = new Ciclos(await ler("ciclos", {})); }
export async function salvarHistorico() {
  avisar();
  if (!exemplo) await gravar("ciclos", ciclos.dados());
}
export async function trocarHistorico(dados) { exemplo = false; ciclos = new Ciclos(dados); await salvarHistorico(); }
export function entrarNoExemplo() { exemplo = true; ciclos = new Ciclos(historicoDeExemplo()); avisar(); }
export async function sairDoExemplo() { exemplo = false; await carregarHistorico(); avisar(); }
