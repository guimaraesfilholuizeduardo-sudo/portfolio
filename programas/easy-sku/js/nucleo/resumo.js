// Números do painel: cadastros de hoje, da semana e do mês, média das semanas fechadas e previsão da semana.
// Só lê o histórico das semanas; a contagem continua em ciclos.js.
import { DIAS } from "./ciclos.js";
import { iso, lerDia, somarDias, diasEntre } from "./datas.js";

const registrosDe = (c) => c.entries || [];
/** Semana fechada antes da hora (troca de planilha) não entra na média. */
const completa = (c) => !lerDia(c.start) || !lerDia(c.end) || diasEntre(c.start, c.end) >= DIAS - 1;

/** Até este dia da semana o ritmo ainda engana: 20 SKUs no primeiro dia virariam 140. */
export const DIAS_CEDO = 2;

export function resumir(ciclos, agora = new Date()) {
  const hoje = iso(agora), registros = ciclos.todas().flatMap(registrosDe), noDia = (d) => registros.filter((e) => e.date === d).length;
  const fechadas = ciclos.arquivo.filter(completa), doMes = registros.filter((e) => (e.date || "").startsWith(hoje.slice(0, 7)));
  const total = ciclos.registros.length, dia = ciclos.iniciado ? diasEntre(ciclos.ativo.start, hoje) + 1 : 0, vencida = dia > DIAS;
  const media = fechadas.length ? fechadas.reduce((n, c) => n + registrosDe(c).length, 0) / fechadas.length : null, cedo = dia > 0 && dia <= DIAS_CEDO;
  return {
    hoje: noDia(hoje), ontem: noDia(somarDias(hoje, -1)),
    semana: total, dia, vencida,
    mes: doMes.length, mesAprox: doMes.filter((e) => e.aprox).length,
    media, fechadas: fechadas.length, cedo,
    // a partir do dia 3, o ritmo da semana levado aos 7 dias: 19 SKUs em 5 dias = 3,8 por dia = 27 na semana. Antes disso, a média das semanas completas.
    previsao: cedo ? (media === null ? null : Math.max(total, Math.round(media))) : total && dia > 0 && !vencida ? Math.max(total, Math.round((total / dia) * DIAS)) : null,
    dias: Array.from({ length: 14 }, (_, i) => somarDias(hoje, i - 13)).map((d) => ({ dia: d, total: noDia(d) })),
  };
}
