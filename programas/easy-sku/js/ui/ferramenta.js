// Peças que se repetem nas ferramentas: cabeçalho, área para soltar arquivos, tabela e janela.
import { el, botao } from "./dom.js";

/** Tela de uma ferramenta: título, guias, frase, passos e, no alto, o botão que traz o exemplo de volta; o conteúdo embaixo. */
export function tela({ nome, frase, uso, abas, passos = [], aoExemplo }, ...conteudo) {
  const lista = el("ol.passos", { hidden: true }, passos.map((p) => el("li", {}, p)));
  const ajuda = passos.length && botao("Como usar", () => { lista.hidden = !lista.hidden; ajuda.setAttribute("aria-expanded", !lista.hidden); }, "leve");
  if (ajuda) ajuda.setAttribute("aria-expanded", "false");
  return el("div.ferramenta", {}, el("header.topo", {},
    el("div.titulo", {}, el("h1", {}, nome), el("div.ajuda", {}, ajuda || null, aoExemplo && botao("Recarregar o exemplo", () => aoExemplo()))),
    abas && el("nav.guias", { "aria-label": nome }, abas.map((a) => el("a", { href: `#${a.id}`, "aria-current": a.atual && "page" }, a.nome))),
    el("p", {}, frase), uso && el("p.uso", {}, uso), passos.length ? lista : null), ...conteudo);
}

const aceita = (nome, tipos) => tipos.some((t) => nome.toLowerCase().endsWith(t));

/** Abre o seletor de arquivos. Devolve [{ nome, handle, obter() }]; o handle só existe no Chrome e no Edge. */
export async function escolherArquivos({ tipos, descricao, varios = false }) {
  if ("showOpenFilePicker" in window) {
    try {
      const handles = await window.showOpenFilePicker({ id: "easysku", multiple: varios, types: [{ description: descricao, accept: { "application/octet-stream": tipos } }] });
      return handles.map(deHandle);
    } catch (e) { if (e.name === "AbortError") return []; if (e.name !== "SecurityError") throw e; }   // dentro de outra página o navegador só aceita o seletor comum
  }
  return new Promise((ok) => {
    const i = el("input", { type: "file", accept: tipos.join(","), multiple: varios });
    i.addEventListener("change", () => ok([...i.files].map(deArquivo)));
    i.addEventListener("cancel", () => ok([]));
    i.click();
  });
}
export const deHandle = (handle) => ({ nome: handle.name, handle, obter: () => handle.getFile() });
export const deArquivo = (f) => ({ nome: f.name, handle: null, obter: async () => f });
export const bytesDe = async (arquivo) => new Uint8Array(await (await arquivo.obter()).arrayBuffer());

/** Área para soltar ou escolher arquivos. aoReceber([arquivos]) */
export function areaDeArquivo({ titulo, dica, tipos, descricao, varios = false, aoReceber, aoRecusar }) {
  const rotulo = el("strong", {}, titulo), ajuda = el("span", {}, dica);
  const raiz = el("button.soltar", { type: "button", onclick: async () => { const a = await escolherArquivos({ tipos, descricao, varios }); if (a.length) aoReceber(a); } }, rotulo, ajuda);
  const sobre = (sim) => raiz.classList.toggle("sobre", sim);
  raiz.addEventListener("dragover", (e) => { e.preventDefault(); sobre(true); });
  raiz.addEventListener("dragleave", () => sobre(false));
  raiz.addEventListener("drop", async (e) => {
    e.preventDefault(); sobre(false);
    // o conteúdo do evento some depois da primeira espera: tudo é pedido de uma vez
    const pedidos = [...e.dataTransfer.items].filter((i) => i.kind === "file").map((i) => { const f = i.getAsFile(); return (i.getAsFileSystemHandle?.() ?? Promise.resolve(null)).catch(() => null).then((h) => (h?.kind === "file" ? deHandle(h) : f && !h ? deArquivo(f) : null)); });
    const certos = (await Promise.all(pedidos)).filter((a) => a && aceita(a.nome, tipos));
    if (certos.length) aoReceber(varios ? certos : certos.slice(0, 1));
    else aoRecusar?.(`Solte um arquivo ${tipos.join(", ")}.`);
  });
  return { raiz, mudar(t, d) { rotulo.textContent = t; if (d !== undefined) ajuda.textContent = d; } };
}

const ordenador = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });
/** Tabela com ordem por coluna. colunas: [{ titulo, valor(item), ver(item), classe }]; ver monta a célula, valor serve para ordenar. */
export function tabela({ colunas, vazio = "Nada para mostrar.", aoEscolher, classeDaLinha, pagina = 200 }) {
  let itens = [], ordem = -1, contrario = false, limite = pagina;
  const corpo = el("tbody"), fim = el("div.mais"), cabecas = colunas.map((c, i) => el("th" + (c.classe ? `.${c.classe}` : ""), { scope: "col" }, el("button", { type: "button", onclick: () => { contrario = ordem === i && !contrario; ordem = i; mostrar(); } }, c.titulo)));
  const raiz = el("div.rolagem", {}, el("table", {}, el("thead", {}, el("tr", {}, cabecas)), corpo), fim);
  function linha(item) {
    const tr = el("tr" + (classeDaLinha?.(item) ? `.${classeDaLinha(item)}` : ""), {}, colunas.map((c) => el("td" + (c.classe ? `.${c.classe}` : ""), {}, (c.ver || c.valor)(item) ?? "")));
    if (aoEscolher) {
      tr.tabIndex = 0; tr.classList.add("clicavel");
      tr.addEventListener("click", (e) => { if (!e.target.closest("button")) aoEscolher(item); });
      tr.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target === tr) aoEscolher(item); });
    }
    return tr;
  }
  function mostrar() {
    const vistos = ordem < 0 ? itens : [...itens].sort((a, b) => { const x = colunas[ordem].valor(a), y = colunas[ordem].valor(b); return (typeof x === "number" && typeof y === "number" ? x - y : ordenador.compare(x ?? "", y ?? "")) * (contrario ? -1 : 1); });
    cabecas.forEach((th, i) => (i === ordem ? th.setAttribute("aria-sort", contrario ? "descending" : "ascending") : th.removeAttribute("aria-sort")));
    corpo.replaceChildren(...(vistos.length ? vistos.slice(0, limite).map(linha) : [el("tr", {}, el("td.vazio", { colSpan: colunas.length }, vazio))]));
    fim.replaceChildren(...(vistos.length > limite ? [botao(`Mostrar mais (${(vistos.length - limite).toLocaleString("pt-BR")} fora da tela)`, () => { limite += pagina * 5; mostrar(); })] : []));
  }
  mostrar();
  return { raiz, definir(novos) { itens = novos; limite = pagina; mostrar(); }, acrescentar(novos) { itens.push(...novos); mostrar(); }, get itens() { return itens; } };
}

/** Janela sobre a página, com título e botão de fechar. */
export function janela(titulo, ...conteudo) {
  const d = el("dialog.janela-solta", { "aria-label": titulo }, el("header", {}, el("h2", {}, titulo), botao("Fechar", () => d.close())), el("div.dentro", {}, ...conteudo));
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}

/** Cartões de números que também filtram a tabela. itens: [{ id, nome, classe }] */
export function contadores(itens, aoEscolher) {
  const numeros = new Map(), botoes = itens.map((i) => { const n = el("b", {}, "0"); numeros.set(i.id, n); return el("button" + (i.classe ? `.${i.classe}` : ""), { type: "button", "aria-pressed": "false", onclick: () => { marcar(i.id); aoEscolher?.(i.id); } }, n, el("span", {}, i.nome)); });
  const marcar = (id) => botoes.forEach((b, k) => b.setAttribute("aria-pressed", itens[k].id === id));
  return { raiz: el("div.contadores", {}, botoes), marcar, definir(valores) { for (const [id, v] of Object.entries(valores)) numeros.get(id).textContent = v.toLocaleString("pt-BR"); } };
}
