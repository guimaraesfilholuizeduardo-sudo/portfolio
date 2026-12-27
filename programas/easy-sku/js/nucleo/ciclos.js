// Guarda o que foi cadastrado em cada semana (ciclo de 7 dias) e arquiva as semanas encerradas.
// O formato é o mesmo dos arquivos do programa (.sup2cleng_*.json), então o histórico antigo entra sem conversão:
//   ativo:   { cycle_num, start, baseline: [sku], entries: [{ date, sku, resp, proc }] }
//   arquivo: [{ cycle_num, start, end, entries }]       foto: { date, baseline }
// Diferença para o programa: SKUs que ficaram amarelos depois da última leitura e antes de a semana vencer entram na
// semana que está fechando, com aprox: true (a data exata não é conhecida). No programa eles não eram contados.
import { iso, lerDia, somarDias, diasEntre, ddmm } from "./datas.js";

export const DIAS = 7, SEM_PROCESSO = "SEM PROCESSO", EM_ANDAMENTO = "EM ANDAMENTO";

export class Ciclos {
  constructor({ ativo = {}, arquivo = [], foto = {} } = {}) { this.ativo = ativo; this.arquivo = arquivo; this.foto = foto; }

  dados() { return { ativo: this.ativo, arquivo: this.arquivo, foto: this.foto }; }
  get registros() { return this.ativo.entries || []; }
  get iniciado() { return !!lerDia(this.ativo.start); }

  /** Semanas arquivadas e a ativa, da mais antiga para a mais nova. */
  todas() {
    if (!this.iniciado) return [...this.arquivo];
    return [...this.arquivo, { cycle_num: this.ativo.cycle_num ?? "?", start: this.ativo.start || "", end: EM_ANDAMENTO, entries: this.registros }];
  }

  _comecar(numero, cadastrados, hoje) {
    this.ativo = { cycle_num: numero, start: hoje, baseline: [...cadastrados], entries: [] };
    this.foto = { date: hoje, baseline: [...cadastrados] };
  }

  /** Outra planilha: guarda o que já foi contado e deixa a próxima leitura começar uma semana nova. */
  encerrar(agora = new Date()) {
    const { cycle_num: numero = 1, start } = this.ativo, contou = this.registros.length > 0;
    if (contou) this.arquivo.push({ cycle_num: numero, start, end: iso(agora), entries: this.registros });
    this.ativo = { cycle_num: contou ? numero + 1 : numero };
  }

  /** Recomeça a semana atual sem arquivar. */
  reiniciar(cadastrados, agora = new Date()) { this._comecar(this.ativo.cycle_num ?? 1, cadastrados, iso(agora)); }

  /** Compara a planilha com o começo da semana e registra os SKUs que ficaram amarelos desde então. */
  atualizar(cadastrados, mapa, agora = new Date()) {
    const hoje = iso(agora), inicio = this.ativo.start;
    if (!this.iniciado) return this._comecar(this.ativo.cycle_num ?? 1, cadastrados, hoje);
    const conhecidos = new Set([...(this.ativo.baseline || []), ...this.registros.map((e) => e.sku)]);
    const novos = [...cadastrados].filter((s) => !conhecidos.has(s)).map((sku) => ({ sku, resp: mapa.get(sku).resp, proc: mapa.get(sku).proc }));
    const venceu = diasEntre(inicio, hoje) >= DIAS, fim = somarDias(inicio, DIAS - 1);
    if (novos.length) {
      (this.ativo.entries ??= []).push(...novos.map((n) => ({ date: venceu ? fim : hoje, ...n, ...(venceu ? { aprox: true } : {}) })));
    }
    if (venceu) {
      const numero = this.ativo.cycle_num ?? 1;
      this.arquivo.push({ cycle_num: numero, start: inicio, end: fim, entries: this.registros });
      this._comecar(numero + 1, cadastrados, hoje);
    } else if (this.foto.date !== hoje) this.foto = { date: hoje, baseline: [...cadastrados] };
  }

  situacao(agora = new Date()) {
    const hoje = iso(agora), dia = diasEntre(this.ativo.start, hoje) + 1;
    return { numero: this.ativo.cycle_num ?? 1, inicio: this.ativo.start, dia, faltam: Math.max(0, DIAS - dia),
      total: this.registros.length, hoje: this.registros.filter((e) => e.date === hoje).length };
  }

  /** SKUs que ainda não estavam cadastrados na primeira leitura de hoje. */
  novosHoje(skus, agora = new Date()) {
    if (this.foto.date !== iso(agora)) return new Set();
    const antes = new Set(this.foto.baseline || []);
    return new Set([...skus].filter((s) => !antes.has(s)));
  }
}

export const nomeDaSemana = (c) => `Sem.${c.cycle_num ?? "?"}`;

/** [início, fim] em dd/mm; a semana em andamento termina 6 dias depois do início. */
export function periodo(c) {
  const { start = "", end = "" } = c, aberta = !end || end === EM_ANDAMENTO;
  const ultimo = aberta ? (lerDia(start) ? ddmm(somarDias(start, DIAS - 1)) : "atual") : ddmm(end) || end.slice(0, 5);
  return [ddmm(start) || start.slice(0, 5) || "?", ultimo];
}

/** SKUs e processos por semana; rotulo(ciclo) dá o nome da semana. */
export function contarProcessos(ciclos, rotulo = nomeDaSemana) {
  const skus = new Map(), semanas = [...new Set(ciclos.map(rotulo))], porSemana = new Map();
  for (const c of ciclos) for (const e of c.entries || []) {
    const proc = (e.proc || "").trim() || SEM_PROCESSO, s = rotulo(c);
    if (!skus.has(proc)) skus.set(proc, new Map());
    skus.get(proc).set(s, (skus.get(proc).get(s) || 0) + 1);
  }
  const soma = (m) => [...m.values()].reduce((a, b) => a + b, 0);
  for (const m of skus.values()) for (const s of m.keys()) porSemana.set(s, (porSemana.get(s) || 0) + 1);
  const linhas = [...skus].map(([processo, m]) => ({ processo, ativas: m.size, total: soma(m), porSemana: semanas.map((s) => m.get(s) || 0) }))
    .sort((a, b) => b.ativas - a.ativas || b.total - a.total);
  return { semanas, linhas, unicosPorSemana: semanas.map((s) => porSemana.get(s) || 0), total: linhas.reduce((n, l) => n + l.total, 0) };
}

/** Aceita um histórico exportado pelo site ou um ou mais arquivos do programa; devolve só o que reconheceu. */
export function lerHistorico(json) {
  const lista = (x) => Array.isArray(x) && x.every((c) => c && typeof c === "object" && Array.isArray(c.entries) && typeof c.start === "string");
  if (lista(json) && json.length) return { arquivo: json };
  if (!json || typeof json !== "object" || Array.isArray(json)) return {};
  if (json.ativo || json.arquivo) {
    const saida = {};
    if (json.ativo && lerDia(json.ativo.start) && Array.isArray(json.ativo.baseline)) saida.ativo = json.ativo;
    if (lista(json.arquivo)) saida.arquivo = json.arquivo;
    if (Array.isArray(json.foto?.baseline)) saida.foto = json.foto;
    return saida;
  }
  if ("cycle_num" in json && lerDia(json.start) && Array.isArray(json.baseline)) return { ativo: json };
  return "date" in json && Array.isArray(json.baseline) ? { foto: json } : {};
}
