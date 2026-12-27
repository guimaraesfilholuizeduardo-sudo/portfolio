// Tela inicial: o painel de cadastros e, embaixo, as ferramentas. Sem histórico, o painel aparece com dados de exemplo e avisa.
import { el, botao, escolha } from "./ui/dom.js";
import { icone } from "./ui/icones.js";
import { criarPainel } from "./ui/painel.js";
import { FERRAMENTAS, MENU } from "./registro.js";
import { ciclos, exemplo, aoMudarHistorico, sairDoExemplo } from "./historico.js";
import { historicoDeExemplo } from "./exemplos/planilhas.js";
import { Ciclos } from "./nucleo/ciclos.js";
import { semAcento } from "./nucleo/descricoes.js";
import { ler } from "./nucleo/guardado.js";

export function montarInicio() {
  let modo = "skus";
  const seletor = escolha([["skus", "SKUs cadastrados"], ["processos", "Processos diferentes"]], modo, (v) => { modo = v; desenhar(); });
  seletor.setAttribute("aria-label", "O que mostrar no gráfico");
  const painel = criarPainel({ seletor }), contar = () => { location.hash = "cods-livres"; };
  const aviso = el("div.faixa-aviso"), detalhes = botao("Ver detalhes", contar);

  function desenhar() {
    const vazio = !ciclos.todas().length;
    aviso.hidden = !vazio && !exemplo; detalhes.hidden = vazio;
    aviso.replaceChildren(el("span", {}, vazio ? "Dados de exemplo, inventados. Escolha a sua planilha para ver os seus números." : "Você está vendo dados de exemplo. Nada disto é gravado."), vazio ? botao("Escolher a planilha", contar, "primario") : botao("Sair do exemplo", sairDoExemplo));
    painel.mostrar(vazio ? new Ciclos(historicoDeExemplo()) : ciclos, modo);
  }
  aoMudarHistorico(desenhar);

  // ---------------- ferramentas ----------------
  const abrir = (f) => { location.hash = f.id; }, simples = (t) => semAcento(t).toLowerCase();
  const textoDe = (f) => simples([f.nome, f.antes, f.frase].filter(Boolean).join(" "));
  const itens = MENU.filter((m) => m.grupo).map((m) => {
    const i = { m, telas: m.telas.map((f) => ({ f, texto: textoDe(f) })), achada: m.telas[0] };
    i.botao = el("button.ferr", { type: "button", onclick: () => abrir(i.achada) }, icone(m.icone), el("b", {}, m.nome), el("span", {}, m.frase));
    return i;
  });
  const grupos = [...new Set(itens.map((i) => i.m.grupo))].map((g) => ({ g, raiz: el("section", {}, el("h3", {}, g), itens.filter((i) => i.m.grupo === g).map((i) => i.botao)) }));
  const busca = el("input", { type: "search", placeholder: "Buscar ferramenta", "aria-label": "Buscar ferramenta", autocomplete: "off" }), nenhuma = el("p.suave", { role: "status", hidden: true }, "Nenhuma ferramenta com esse nome.");
  function procurar() {
    const termos = simples(busca.value).split(/\s+/).filter(Boolean);
    for (const i of itens) {
      const bate = (texto) => termos.every((x) => texto.includes(x)), certa = i.telas.find((t) => bate(t.texto)) || (bate(simples(`${i.m.nome} ${i.m.frase}`)) && i.telas[0]);
      i.botao.hidden = !certa; i.achada = certa?.f || i.telas[0].f;   // "curta" abre direto a guia Curta
    }
    for (const { g, raiz: r } of grupos) r.hidden = itens.every((i) => i.m.grupo !== g || i.botao.hidden);
    nenhuma.hidden = itens.some((i) => !i.botao.hidden);
  }
  busca.addEventListener("input", procurar);
  busca.addEventListener("keydown", (e) => { const primeira = itens.find((i) => !i.botao.hidden); if (e.key === "Enter" && busca.value.trim() && primeira) abrir(primeira.achada); });
  const recentes = el("p.recentes", { hidden: true });
  async function mostrarRecentes() {
    const usadas = (await ler("recentes", [])).map((id) => FERRAMENTAS.find((f) => f.id === id)).filter(Boolean);
    recentes.hidden = !usadas.length;
    recentes.replaceChildren(el("span", {}, "Abertas recentemente:"), ...usadas.map((f) => el("a", { href: `#${f.id}` }, f.nome)));
  }

  const raiz = el("div.inicio", {},
    el("header.topo", {}, el("div.titulo", {}, el("h1", {}, "Painel de cadastros"), detalhes), el("p", {}, "O Easy SKU ajuda no cadastro de produtos e mostra quantos SKUs entraram no dia, na semana e no mês.")),
    aviso, painel.raiz,
    el("div.topo.entrada-ferramentas", {}, el("div.titulo", {}, el("h2", {}, "Ferramentas"), el("div.busca-inicio", {}, busca)), recentes), nenhuma, el("div.dupla.grupos", {}, grupos.map((g) => g.raiz)));
  return { raiz, aoMostrar() { busca.value = ""; procurar(); mostrarRecentes(); desenhar(); } };
}
