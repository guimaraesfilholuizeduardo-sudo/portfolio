// O exemplo pronto. mostrarNaFerramenta() enche a ferramenta com ele. abrirExemplo() abre a janela com a planilha e o
// antes e depois: roda a ferramenta DE VERDADE nos dados de exemplo (as mesmas funções das abas), marca o que foi ajustado e compara o tempo medido com a estimativa de fazer na mão (guia.js, "seg").
import { el, botao } from "../ui/dom.js";
import { GUIA, porExtenso } from "../guia.js";
import { EXEMPLOS } from "./dados.js";
import { vigiarExemplo } from "./na_ferramenta.js";
import { abrirPlanilha } from "../ui/planilha.js";
import { criarXlsx } from "../nucleo/xlsx.js";
import { baixar, criarZip } from "../nucleo/zip.js";

const numero = (n) => n.toLocaleString("pt-BR");
const menosMovimento = matchMedia("(prefers-reduced-motion: reduce)");

/** sub: a explicação da subaba aberta (guia.js, "subs"), nas ferramentas que têm subabas. */
const exemploDe = (nome, sub) => { const g = { ...GUIA[nome], ...sub }; return [g, EXEMPLOS[g.ex || g.id](g)]; };
export function mostrarNaFerramenta(nome, tela, sub) {
  const partes = tela.querySelectorAll(".conteudo-subaba"), parte = partes[GUIA[nome].subs?.indexOf(sub)] || tela;
  // a pessoa já usou a ferramenta, e o que ela fez chegou até aqui (do Modo 1 para o Modo 2, por exemplo)
  if (tela.querySelector("[data-mexida]") && [...parte.querySelectorAll("textarea")].some((t) => t.value)) return;
  vigiarExemplo(parte);
  return exemploDe(nome, sub)[1].naFerramenta?.(tela);
}

export function abrirExemplo(nome, sub) {
  const [g, ex] = exemploDe(nome, sub);
  const qtd = ex.quantidade ?? ex.linhas.length;
  const segMao = qtd * g.seg;
  const urls = [];
  let vivo = true, pausada = false;

  const conta = `Estimativa: ${numero(qtd)} ${g.item[qtd === 1 ? 0 : 1]} × ${g.seg} s cada`;
  const aqui = el("strong", {}, "ainda não rodou");
  const aquiNota = el("span", {}, "O tempo é medido na hora");
  const caixaAqui = el("div.aqui", { "aria-live": "polite" }, el("span", {}, "Com a ferramenta"), aqui, aquiNota);
  const btRodar = botao(ex.acao, rodar, "primario");
  const resumo = el("p", {}, ex.nota);
  const pe = el("div.ex-pe", {}, resumo);

  // as planilhas do exemplo: abrir aqui mesmo ou baixar. A pronta só existe depois que a ferramenta roda
  const daSaida = [];
  const faixaExcel = ex.planilhas || ex.paraTestar ? el("div.ex-excel", {}, cartaoExcel("Excel de entrada", ex.planilhas?.entrada), cartaoExcel("Excel pronto", ex.planilhas?.saida, true), cartaoFotos(ex.paraTestar)) : null;
  /** As fotos do exemplo em um ZIP, para quem quer testar a ferramenta e não tem fotos à mão. fotos: [[nome no ZIP, arquivo do acervo]] */
  function cartaoFotos(fotos) {
    if (!fotos) return null;
    const parada = `${fotos.length} fotos em um ZIP`, nota = el("small", {}, parada);
    const bt = botao("Baixar", async () => {
      bt.disabled = true; nota.textContent = "Juntando as fotos…";
      try {
        const itens = await Promise.all(fotos.map(async ([nome, arquivo]) => {
          const r = await fetch(`midia/exemplos/${arquivo}`);
          if (!r.ok) throw new Error(`a foto ${arquivo} não carregou`);
          return { nome, dados: await r.blob() };
        }));
        await baixar(await criarZip(itens), "fotos_de_exemplo.zip");
        nota.textContent = parada;
      } catch (erro) { console.error(erro); nota.textContent = "Não consegui juntar as fotos. Tente de novo."; }
      bt.disabled = false;
    });
    bt.setAttribute("aria-label", "Baixar: Fotos de exemplo");
    return el("div", {}, el("span.fotos-icone", { "aria-hidden": "true" }), el("p", {}, el("b", {}, "Fotos de exemplo"), nota), bt);
  }
  function cartaoExcel(rotulo, planilha, saida = false) {
    if (!planilha) return null;
    const nota = el("small", {}, saida ? "Aparece depois de rodar o exemplo" : planilha.arquivo);
    let abas = null;
    const usar = (fazer) => async (e) => {
      const bt = e.currentTarget;
      bt.disabled = true;
      try { abas ||= typeof planilha.abas === "function" ? await planilha.abas() : planilha.abas; await fazer(); }
      catch (erro) { console.error(erro); nota.textContent = "Não consegui montar a planilha. Tente de novo."; }
      bt.disabled = false;
    };
    const salvar = async () => baixar(await criarXlsx(abas), planilha.arquivo);
    const botoes = [botao("Abrir aqui", usar(() => abrirPlanilha({ arquivo: planilha.arquivo, abas, legenda: `${rotulo} do exemplo. ${ex.nota}`, baixar: salvar }))), botao("Baixar", usar(salvar))];
    botoes.forEach((b) => { b.disabled = saida; b.setAttribute("aria-label", `${b.textContent}: ${rotulo}`); });
    if (saida) daSaida.push((pronto) => { abas = null; botoes.forEach((b) => { b.disabled = !pronto; }); if (pronto) nota.textContent = planilha.arquivo; });
    return el("div", {}, el("span.pl-icone", { "aria-hidden": "true" }), el("p", {}, el("b", {}, rotulo), nota), ...botoes);
  }

  const linhas = ex.linhas.map((l, i) => {
    const depois = el("td.depois", {}, el("span.espera", {}, "…")), nota = el("td.nota", {});
    const tr = el("tr", {}, el("td.n", {}, String(i + 1)), el("td.antes", {}, l.antes), depois, nota);
    return { tr, depois, nota };
  });
  const tabela = el("div.ex-tabela", { tabIndex: 0, role: "region", "aria-label": "Dados do exemplo" }, el("table", {},
    el("thead", {}, el("tr", {}, el("th.n", {}, ""), el("th", {}, ex.titulos[0]), el("th", {}, ex.titulos[1]), el("th.nota", {}, ex.titulos[2] || "O que mudou"))),
    el("tbody", {}, linhas.map((l) => l.tr))));

  const dlg = el("dialog.exemplo", { "aria-label": `Exemplo: ${nome}` },
    el("div.ex-topo", {}, el("img", { src: `midia/pecas/${g.peca}.webp`, alt: "", width: "84", height: "84" }),
      el("div", {}, el("h2", {}, ex.manchete), el("p", {}, ex.historia)),
      el("button.ex-fechar", { type: "button", "aria-label": "Fechar o exemplo", onclick: () => dlg.close() }, "✕")),
    el("div.ex-placar", {},
      el("div", {}, el("span", {}, "Na mão"), el("strong", {}, `cerca de ${porExtenso(segMao)}`), el("span", {}, conta)),
      caixaAqui, btRodar),
    faixaExcel, ex.faixa ? ex.faixa() : null, tabela, pe);
  dlg.addEventListener("close", () => { if (pausada) return; vivo = false; urls.forEach((u) => URL.revokeObjectURL(u)); ex.encerrar?.(); dlg.remove(); });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  document.body.append(dlg);
  dlg.showModal();
  rodar();

  // o editor manual abre em tela cheia: a janela sai da frente e volta no mesmo lugar quando ele fecha
  let rolagem = 0;
  ex.janela = {
    esconder() { rolagem = tabela.scrollTop; pausada = true; dlg.close(); },
    voltar() { dlg.showModal(); pausada = false; tabela.scrollTop = rolagem; },
    mostrar: (i, r) => { if (vivo) mostrar(i, r); },
  };

  function mostrar(i, r) {
    const l = linhas[i];
    l.depois.replaceChildren(...[r.depois].flat().map((d) => (d instanceof Blob ? foto(d) : d)));
    l.nota.replaceChildren(...r.notas.map((n) => el("span.marca", {}, n)));
    l.tr.className = `${r.tipo || "feita"} nova`;
  }
  function foto(blob) {
    const u = URL.createObjectURL(blob); urls.push(u);
    return el("img", { src: u, alt: "Foto pronta" });
  }

  async function rodar() {
    btRodar.disabled = true;
    btRodar.textContent = "Rodando…";
    daSaida.forEach((f) => f(false));
    let gasto = 0;
    try {
      await ex.preparar?.();
      await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));
      const t0 = performance.now();
      const relogio = ex.aosPoucos ? setInterval(() => { aqui.textContent = porExtenso((performance.now() - t0) / 1000); }, 100) : 0;
      let feitas = 0;
      let res;
      try {
        res = await ex.rodar((i, r) => { if (vivo) { mostrar(i, r); aquiNota.textContent = `${++feitas} de ${qtd} prontas`; } });
      } finally { clearInterval(relogio); }
      gasto = (performance.now() - t0) / 1000;
      if (!vivo) return;
      if (!ex.aosPoucos) {
        // as primeiras linhas aparecem em sequência, para dar para acompanhar; o tempo medido já terminou
        res.forEach((r, i) => {
          mostrar(i, r);
          const atraso = menosMovimento.matches ? 0 : Math.min(i, 24) * 45;
          for (const c of [linhas[i].depois, linhas[i].nota]) c.style.animationDelay = `${atraso}ms`;
        });
      }
      aqui.textContent = porExtenso(gasto);
      caixaAqui.classList.add("pronto");
      daSaida.forEach((f) => f(true));
      aquiNota.textContent = "Medido agora, no seu navegador";
      resumo.replaceChildren(el("b", {}, ex.resumo(res)), " ", ex.nota);
      btRodar.textContent = "Rodar de novo";
      // na Vitrine a planilha com as fotos é o resultado: ela abre sozinha, e fechar volta para o antes e depois
      if (ex.abrePlanilha) { ex.abrePlanilha = false; faixaExcel.querySelector('[aria-label="Abrir aqui: Excel pronto"]').click(); }
    } catch (e) {
      console.error(e);
      if (!vivo) return;
      aqui.textContent = "não terminou";
      resumo.textContent = `O exemplo parou no meio: ${e?.message || e}. Clique para tentar de novo.`;
      btRodar.textContent = "Tentar de novo";
    }
    btRodar.disabled = false;
  }
}
