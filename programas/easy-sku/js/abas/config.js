// Configurações: listas, limites, posições da ficha e backup.
import { el, botao, campo, escolha, marcar, situacao, plural } from "../ui/dom.js";
import { tela, escolherArquivos, bytesDe } from "../ui/ferramenta.js";
import { perguntar } from "../ui/dialogos.js";
import { config, mudarConfig, lista, carregarConfig } from "../config.js";
import { MODELO_PADRAO } from "../nucleo/ficha.js";
import { lerCsv, decodificar } from "../nucleo/csv.js";
import { ler, gravar, apagarTudo, protegerDados, dadosProtegidos, soNaMemoria } from "../nucleo/guardado.js";
import { baixar } from "../nucleo/zip.js";
import { carimbo, ddmmaaaa, iso } from "../nucleo/datas.js";
import { lerHistorico } from "../nucleo/ciclos.js";
import { lerMacros, juntarMacros } from "./macros.js";
import * as historico from "../historico.js";

function blocoDeLista(qual, titulo, ajuda) {
  const aviso = situacao(), tirar = botao("Voltar para a lista de exemplo", async () => { await mudarConfig({ listas: { ...config.listas, [qual]: null } }); mostrar(); }, "leve");
  function mostrar() { const l = lista(qual), n = Math.max(0, l.linhas.length - 1); tirar.hidden = !!l.exemplo; aviso.dizer(l.exemplo ? `Em uso: lista de exemplo, com ${plural(n, "nome inventado", "nomes inventados")}.` : `Em uso: ${l.nome}, com ${plural(n, "linha", "linhas")}, carregada em ${ddmmaaaa(l.quando)}.`, l.exemplo ? "alerta" : "ok"); }
  const escolher = botao("Carregar CSV", async () => {
    const [a] = await escolherArquivos({ tipos: [".csv", ".txt"], descricao: "Lista em CSV" });
    if (!a) return;
    try {
      const linhas = lerCsv(await bytesDe(a)).filter((l) => l.some((c) => c.trim()));
      if (linhas.length < 2) throw new Error("a lista está vazia");
      await mudarConfig({ listas: { ...config.listas, [qual]: { nome: a.nome, quando: iso(new Date()), linhas } } }); mostrar();
    } catch (e) { aviso.dizer(`Não deu para usar ${a.nome}: ${e.message}.`, "erro"); }
  });
  mostrar();
  return { mostrar, raiz: el("section.quadro.pilha", {}, el("h2", {}, titulo), el("p", {}, ajuda), aviso.raiz, el("div.linha", {}, escolher, tirar)) };
}

export function montar({ nome, frase, uso }) {
  const marcas = blocoDeLista("marcas", "Lista de marcas", "CSV com o código na primeira coluna e o nome da marca na segunda. A primeira linha é o cabeçalho."), categorias = blocoDeLista("categorias", "Lista de categorias", "CSV com o código na primeira coluna e o nome da categoria na segunda. A primeira linha é o cabeçalho.");

  // ---------------- regras ----------------
  const numero = (valor, min, max) => el("input", { type: "number", min: String(min), max: String(max), value: String(valor) });
  const longa = numero(0, 10, 500), curta = numero(0, 10, 500), avisoRegras = situacao();
  const acentos = escolha([["tirar", "Tirar os acentos (CERAMICA)"], ["manter", "Manter os acentos (CERÂMICA)"]], "tirar", (v) => salvarRegra({ acentos: v }));
  const ponto = marcar("Manter o ponto dentro dos números na longa e na curta (2.5 em vez de 2 5)", false, (v) => salvarRegra({ pontoNoNumero: v }));
  const maiuscula = marcar("Marca toda em maiúsculas na descrição do e-commerce", true, (v) => salvarRegra({ marcaMaiuscula: v }));
  const medida = marcar("Medidas em minúsculas na descrição do e-commerce (60x60cm em vez de 60X60Cm)", true, (v) => salvarRegra({ medidaMinuscula: v }));
  async function salvarRegra(partes) { try { await mudarConfig(partes); avisoRegras.dizer("Salvo.", "ok"); } catch (e) { avisoRegras.dizer(`${e.message}.`, "erro"); } }
  for (const [entrada, qual] of [[longa, "longa"], [curta, "curta"]]) entrada.addEventListener("change", () => { const v = Number(entrada.value); if (!Number.isInteger(v) || v < 10 || v > 500) { avisoRegras.dizer("Use um limite entre 10 e 500 letras.", "erro"); entrada.value = config.limites[qual]; return; } salvarRegra({ limites: { ...config.limites, [qual]: v } }); });

  // ---------------- ficha ----------------
  const avisoFicha = situacao(), guias = { basicos: el("input", { type: "text" }), ecommerce: el("input", { type: "text" }) }, de = numero(1, 1, 100000), deEcommerce = numero(1, 1, 100000), ate = numero(1, 1, 100000);
  const COLUNAS = [["sku", "SKU"], ["marca", "Marca"], ["longa", "Descrição longa"], ["curta", "Descrição curta"], ["ncm", "NCM"], ["cest", "CEST"], ["categoria", "Categoria"], ["ecommerce", "Descrição e-commerce"]], NA_ECOMMERCE = new Set(["categoria", "ecommerce"]);
  const letras = Object.fromEntries(COLUNAS.map(([k]) => [k, el("input", { type: "text", maxLength: 3 })]));
  function preencher() {
    longa.value = config.limites.longa; curta.value = config.limites.curta; acentos.value = config.acentos; ponto.caixa.checked = config.pontoNoNumero; maiuscula.caixa.checked = config.marcaMaiuscula; medida.caixa.checked = config.medidaMinuscula;
    guias.basicos.value = config.modelo.basicos; guias.ecommerce.value = config.modelo.ecommerce; de.value = config.modelo.de; deEcommerce.value = config.modelo.deEcommerce; ate.value = config.modelo.ate;
    for (const k in letras) letras[k].value = config.modelo.colunas[k];
    marcas.mostrar(); categorias.mostrar();
  }
  async function salvarFicha() {
    const m = { basicos: guias.basicos.value.trim(), ecommerce: guias.ecommerce.value.trim(), de: Number(de.value), deEcommerce: Number(deEcommerce.value), ate: Number(ate.value), colunas: Object.fromEntries(Object.entries(letras).map(([k, e]) => [k, e.value.trim().toUpperCase()])) };
    const repetida = (nomes) => { const v = nomes.map((k) => m.colunas[k]); return new Set(v).size !== v.length; };
    const erro = !m.basicos || !m.ecommerce ? "Escreva o nome das duas guias." : ![m.de, m.deEcommerce, m.ate].every(Number.isInteger) || m.de < 1 || m.deEcommerce < 1 || m.ate < m.de ? "A última linha precisa vir depois da primeira." : m.ate - m.de > 20000 ? "Use no máximo 20.000 linhas por ficha."
      : Object.values(m.colunas).some((c) => !/^[A-Z]{1,3}$/.test(c) || (c.length === 3 && c > "XFD")) ? "Cada coluna precisa ser uma letra do Excel, como B ou BG." : repetida(["sku", "marca", "longa", "curta", "ncm", "cest"]) || repetida(["categoria", "ecommerce"]) ? "Há duas informações na mesma coluna." : "";
    if (erro) { avisoFicha.dizer(erro, "erro"); return; }
    await mudarConfig({ modelo: m }); preencher(); avisoFicha.dizer("Posições salvas. A próxima análise já usa estas.", "ok");
  }

  // ---------------- backup ----------------
  const avisoBackup = situacao(), protecao = el("p.suave");
  async function mostrarProtecao() { protecao.textContent = soNaMemoria ? "Este navegador não está deixando guardar dados. O que você fizer some quando a página fechar." : await dadosProtegidos() ? "O navegador vai manter estes dados até você apagar." : "O navegador pode apagar estes dados se faltar espaço ou se o site ficar muito tempo sem uso. Faça backup de vez em quando."; }
  async function exportar() {
    const ativos = await ler("ciclos", {}), tudo = { easysku: 1, em: new Date().toISOString(), config: await ler("config", {}), ciclos: ativos, planilha: await ler("livres.nome", ""), macros: await ler("macros", []) };
    const baixou = await baixar(new Blob([JSON.stringify(tudo, null, 1)], { type: "application/json" }), `backup_easy_sku_${carimbo()}.json`);
    if (!baixou) avisoBackup.dizer("O backup não foi baixado. Clique de novo para tentar.", "alerta");
    else avisoBackup.dizer("Backup baixado. Ele tem as configurações, as listas, o histórico das semanas e as macros.", "ok");
  }
  async function importar() {
    const arquivos = await escolherArquivos({ tipos: [".json"], descricao: "Backup do Easy SKU", varios: true });
    if (!arquivos.length) return;
    try {
      const novo = {}, juntas = [];
      for (const a of arquivos) {
        let j; try { j = JSON.parse(decodificar(await bytesDe(a))); } catch { throw new Error(`${a.nome} não é um arquivo de backup`); }
        const m = lerMacros(j), h = lerHistorico(j?.easysku ? j.ciclos : j);
        if (j?.easysku) { novo.config = j.config; novo.planilha = j.planilha; }
        if (!j?.easysku && !m.length && !Object.keys(h).length && !(Array.isArray(j) && !j.length)) throw new Error(`não reconheci o conteúdo de ${a.nome}`);
        juntas.push(...m); Object.assign(novo.historico ??= {}, h);
      }
      const partes = [novo.config && Object.keys(novo.config).length && "as configurações e listas", Object.keys(novo.historico || {}).length && "o histórico das semanas"].filter(Boolean);
      if (partes.length && !await perguntar(`O arquivo vai substituir ${partes.join(" e ")} deste navegador.${juntas.length ? " As macros são somadas às que já existem." : ""}`, "Importar o backup?")) return;
      if (novo.config) { await gravar("config", novo.config); await carregarConfig(); await mudarConfig({}); }
      if (Object.keys(novo.historico || {}).length) { const atual = await ler("ciclos", {}); await historico.trocarHistorico({ ...atual, ...novo.historico }); if (novo.planilha) await gravar("livres.nome", novo.planilha); }
      if (juntas.length) await gravar("macros", juntarMacros(await ler("macros", []), juntas).macros);
      preencher(); avisoBackup.dizer(`Pronto: ${[...partes, juntas.length && plural(juntas.length, "macro", "macros")].filter(Boolean).join(", ") || "nada novo no arquivo"}.`, "ok");
    } catch (e) { avisoBackup.dizer(`Nada foi alterado: ${e.message}.`, "erro"); }
  }
  async function apagar() {
    if (!await perguntar("Configurações, listas, histórico das semanas e macros saem deste navegador. As suas planilhas e documentos não são tocados. Não dá para desfazer.", "Apagar todos os dados do Easy SKU?")) return;
    await apagarTudo(); location.reload();
  }

  preencher(); mostrarProtecao();
  return { aoMostrar() { preencher(); mostrarProtecao(); }, raiz: tela({ nome, frase, uso }, el("div.dupla", {}, marcas.raiz, categorias.raiz),
    el("section.quadro.pilha", {}, el("h2", {}, "Regras das descrições"), el("div.linha.campos", {}, campo("Limite da longa", longa), campo("Limite da curta", curta), el("div.cresce", {}, campo("Acentos na longa e na curta", acentos))), ponto, maiuscula, medida, avisoRegras.raiz),
    el("section.quadro.pilha", {}, el("h2", {}, "Posições da ficha de produto"), el("p", {}, "Onde a conferência da ficha procura cada informação. O nome da guia pode ser só parecido."),
      el("div.dupla", {}, el("div.pilha", {}, campo("Guia dos dados básicos", guias.basicos), el("div.linha.campos", {}, COLUNAS.filter(([k]) => !NA_ECOMMERCE.has(k)).map(([k, t]) => el("div.curto", {}, campo(t, letras[k])))), el("div.linha.campos", {}, el("div.curto", {}, campo("Primeira linha", de)), el("div.curto", {}, campo("Última linha", ate)))),
        el("div.pilha", {}, campo("Guia do e-commerce", guias.ecommerce), el("div.linha.campos", {}, COLUNAS.filter(([k]) => NA_ECOMMERCE.has(k)).map(([k, t]) => el("div.curto", {}, campo(t, letras[k])))), el("div.linha.campos", {}, el("div.curto", {}, campo("Primeira linha", deEcommerce))))),
      el("div.linha", {}, botao("Salvar posições", salvarFicha, "primario"), botao("Voltar ao padrão", async () => { await mudarConfig({ modelo: MODELO_PADRAO }); preencher(); avisoFicha.dizer("Posições de volta ao padrão.", "ok"); }, "leve")), avisoFicha.raiz),
    el("section.quadro.pilha", {}, el("h2", {}, "Backup"), el("p", {}, "Tudo o que o Easy SKU guarda fica neste navegador, neste computador. Outra pessoa ou outro navegador tem os próprios dados. O backup leva tudo de um lugar para outro e também aceita os arquivos .json do programa antigo."), protecao,
      el("div.linha", {}, botao("Exportar backup", exportar, "primario"), botao("Importar backup", importar), botao("Pedir para o navegador manter os dados", async () => { avisoBackup.dizer(await protegerDados() ? "O navegador aceitou manter os dados." : "O navegador não aceitou o pedido. Continue fazendo backup.", "alerta"); mostrarProtecao(); }), botao("Apagar tudo", apagar, "leve")), avisoBackup.raiz)) };
}
