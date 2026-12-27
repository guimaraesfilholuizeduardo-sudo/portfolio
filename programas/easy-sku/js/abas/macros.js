// Banco de macros: guarda códigos VBA para achar, conferir e copiar.
import { el, botao, campo, situacao, plural } from "../ui/dom.js";
import { tela, tabela, janela, areaDeArquivo, bytesDe } from "../ui/ferramenta.js";
import { perguntar, mostrarAviso } from "../ui/dialogos.js";
import { ler, gravar } from "../nucleo/guardado.js";
import { copiarTexto } from "../nucleo/excel.js";
import { decodificar } from "../nucleo/csv.js";
import { baixar } from "../nucleo/zip.js";
import { dataHora } from "../nucleo/datas.js";
import { MACROS_DE_EXEMPLO } from "../exemplos/macros.js";

/** Aceita a lista exportada pelo site ou o arquivo .sup2cleng_macros.json do programa. */
export const lerMacros = (json) => (Array.isArray(json) ? json : json?.macros || []).filter((m) => m && typeof m.name === "string" && typeof m.code === "string").map(({ name, code, added = "" }) => ({ name, code, added: String(added) }));

/** Junta as novas às guardadas. Macro igual não entra de novo; nome repetido com código diferente ganha um número. */
export function juntarMacros(guardadas, novas) {
  const saida = [...guardadas];
  let entraram = 0;
  for (const m of novas) {
    if (saida.some((g) => g.code === m.code)) continue;
    let nome = m.name.trim() || "Macro sem nome";
    for (let n = 2; saida.some((g) => g.name.toLowerCase() === nome.toLowerCase()); n++) nome = `${m.name.trim() || "Macro sem nome"} (${n})`;
    saida.push({ ...m, name: nome }); entraram++;
  }
  return { macros: saida, entraram };
}

export function montar({ nome, frase, uso }) {
  let macros = [], versao = 0;
  const aviso = situacao(), busca = el("input", { type: "search", placeholder: "Buscar pelo nome ou por um trecho do código", "aria-label": "Buscar macro", autocomplete: "off" });
  const tab = tabela({ vazio: "Nenhuma macro por aqui. Adicione um arquivo .txt ou cole o código.", aoEscolher: ver, colunas: [{ titulo: "Nome", classe: "texto", valor: (m) => m.name }, { titulo: "Linhas", classe: "num", valor: (m) => m.code.split("\n").length }, { titulo: "Adicionada em", classe: "junto", valor: (m) => m.added },
    { titulo: "Ações", classe: "junto", valor: () => "", ver: (m) => el("span.linha", {}, botao("Copiar", () => copiar(m), "pequeno"), botao("Ver", () => ver(m), "pequeno"), botao("Remover", () => remover(m), "pequeno")) }] });
  function mostrar() { const t = busca.value.trim().toLowerCase(), v = macros.filter((m) => `${m.name}\n${m.code}`.toLowerCase().includes(t)); tab.definir(v); aviso.dizer(t ? `${v.length} de ${plural(macros.length, "macro", "macros")}.` : plural(macros.length, "macro guardada", "macros guardadas") + "."); }
  busca.addEventListener("input", mostrar);
  async function salvar(novas) { macros = novas; versao++; mostrar(); await gravar("macros", macros).catch((e) => aviso.dizer(`${e.message}.`, "erro")); }
  async function incluir(novas) { const r = juntarMacros(macros, novas); await salvar(r.macros); const repetidas = novas.length - r.entraram; aviso.dizer(`${plural(r.entraram, "macro adicionada", "macros adicionadas")}.${repetidas ? ` ${plural(repetidas, "já estava guardada", "já estavam guardadas")}.` : ""}`, r.entraram ? "ok" : "alerta"); }
  async function copiar(m) { await copiarTexto(m.code); mostrarAviso(`Macro copiada: ${m.name}`); }
  async function remover(m, depois) { if (await perguntar(`"${m.name}" sai do banco de macros. Não dá para desfazer.`, "Remover a macro?")) { await salvar(macros.filter((x) => x !== m)); depois?.(); } }
  function ver(m) {
    const novo = el("input", { type: "text", value: m.name });
    const j = janela(m.name, campo("Nome", novo), el("pre.macro", {}, m.code), el("div.linha", {}, botao("Copiar código", () => copiar(m), "primario"), botao("Salvar nome", async () => { if (!novo.value.trim()) return; await salvar(macros.map((x) => (x === m ? { ...m, name: novo.value.trim() } : x))); j.close(); mostrarAviso("Nome salvo."); }), botao("Remover", () => remover(m, () => j.close()), "leve")));
  }
  function colar() {
    const titulo = el("input", { type: "text", placeholder: "Nome da macro" }), codigo = el("textarea", { rows: 12, placeholder: "Sub MinhaMacro()", spellcheck: false }), falta = situacao();
    const j = janela("Colar uma macro", campo("Nome", titulo), campo("Código", codigo), falta.raiz, el("div.linha", {}, botao("Guardar macro", async () => { if (!codigo.value.trim()) { falta.dizer("Cole o código da macro.", "alerta"); return; } await incluir([{ name: titulo.value.trim() || /\bSub\s+(\w+)/i.exec(codigo.value)?.[1] || "Macro sem nome", code: codigo.value, added: dataHora() }]); j.close(); }, "primario")));
  }
  async function receber(arquivos) {
    const novas = [];
    for (const a of arquivos) try {
      const texto = decodificar(await bytesDe(a));
      if (/\.json$/i.test(a.nome)) { const lidas = lerMacros(JSON.parse(texto)); if (!lidas.length) throw new Error("sem macros"); novas.push(...lidas); } else if (texto.trim()) novas.push({ name: a.nome.replace(/\.\w+$/, ""), code: texto, added: dataHora() });
    } catch { aviso.dizer(`Não consegui ler ${a.nome}.`, "erro"); return; }
    await incluir(novas);
  }
  const zona = areaDeArquivo({ titulo: "Adicionar macros", dica: "Clique ou solte um ou mais arquivos .txt, .bas, .vba ou .json. O nome do arquivo vira o nome da macro.", tipos: [".txt", ".bas", ".vba", ".json"], descricao: "Macros", varios: true, aoReceber: receber, aoRecusar: (t) => aviso.dizer(t, "erro") });
  const carregada = ler("macros", []).then((m) => { macros = m; mostrar(); });
  const exemplo = async () => { await carregada; await incluir(MACROS_DE_EXEMPLO.map((m) => ({ ...m, added: dataHora() }))); };
  const comecar = async () => { if (await ler("macros") !== null) return; await exemplo(); aviso.dizer(`${plural(macros.length, "macro", "macros")} de exemplo. Adicione as suas ou remova estas.`, "ok"); };   // banco esvaziado pela pessoa continua vazio
  return { exemplo, comecar, aoMostrar: async () => { await carregada; const v = versao, guardadas = await ler("macros", []); if (v === versao) { macros = guardadas; mostrar(); } }, raiz: tela({ nome, frase, uso, aoExemplo: exemplo, passos: ["Adicione arquivos de texto com o código ou cole a macro.", "Busque pelo nome ou por um trecho, copie e cole no editor do Excel (Alt + F11).", "As macros ficam neste navegador. Exporte de vez em quando para ter uma cópia."] },
    zona.raiz, el("div.linha", {}, el("div.cresce", {}, busca), botao("Colar uma macro", colar), botao("Exportar todas", () => { if (macros.length) baixar(new Blob([JSON.stringify(macros, null, 2)], { type: "application/json" }), "macros_easy_sku.json"); else aviso.dizer("Não há macros para exportar.", "alerta"); })), aviso.raiz, tab.raiz) };
}
