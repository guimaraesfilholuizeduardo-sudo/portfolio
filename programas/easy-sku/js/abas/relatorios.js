// Relatórios de erro: monta um documento do Word com os problemas encontrados no cadastro.
// Com uma pasta escolhida (Chrome e Edge) cada problema é gravado na hora; sem pasta, o documento é baixado no fim.
// "solto" é o documento que ainda só existe nesta tela: trocar o nome ou escolher uma pasta nunca pode apagá-lo.
import { el, botao, campo, situacao, comPausa, plural, tamanhoDe } from "../ui/dom.js";
import { tela, tabela, escolherArquivos, bytesDe } from "../ui/ferramenta.js";
import { perguntar } from "../ui/dialogos.js";
import { escolherPasta, pedirEscrita, podeGravarEmPasta, Pasta } from "../nucleo/arquivos.js";
import { novoRelatorio, renomearRelatorio, acrescentarProblema, lerProblemas, lerParagrafos, abertura, TIPO_DOCX } from "../nucleo/docx.js";
import { ler, gravar } from "../nucleo/guardado.js";
import { baixar } from "../nucleo/zip.js";
import { dataHora } from "../nucleo/datas.js";

/** Um print inventado, para o exemplo ter imagem: a linha do cadastro com a célula errada marcada. */
async function printDeExemplo() {
  const tela2 = el("canvas", { width: 900, height: 190 }), c = tela2.getContext("2d"), colunas = [["SKU", 150], ["DESCRIÇÃO", 520], ["TENSÃO", 230]];
  const linhas = [["700104", "CHUVEIRO MULTITEMPERATURAS 5500W VELTRANO", "220V"], ["700105", "DUCHA ELETRONICA 6800W VELTRANO", "220V"]];
  c.fillStyle = "#fff"; c.fillRect(0, 0, 900, 190); c.textBaseline = "middle"; c.strokeStyle = "#c9ced8"; c.lineWidth = 1;
  [colunas.map(([t]) => t), ...linhas].forEach((celulas, i) => { let x = 0; celulas.forEach((t, k) => {
    const largura = colunas[k][1], y = i * 63; c.fillStyle = i ? "#fff" : "#1f3f8f"; c.fillRect(x, y, largura, 63); c.strokeRect(x + .5, y + .5, largura - 1, 62);
    c.fillStyle = i ? "#17213b" : "#fff"; c.font = `${i ? 400 : 700} 19px Calibri, Arial, sans-serif`; c.fillText(t, x + 14, y + 33); x += largura; }); });
  c.strokeStyle = "#b3261e"; c.lineWidth = 4; c.strokeRect(673, 66, 223, 57);
  const png = await new Promise((ok) => tela2.toBlob(ok, "image/png"));
  return { dados: new Uint8Array(await png.arrayBuffer()), largura: 900, altura: 190 };
}
const PROBLEMAS_DE_EXEMPLO = [
  { titulo: "Foto não corresponde ao produto", descricao: "a foto enviada para o SKU 700104 mostra um modelo de 127V, e o cadastro é de 220V", print: true },
  { titulo: "NCM incompleto", descricao: "o NCM do SKU 700105 veio com 7 números, e o certo são 8" },
  { titulo: "Medidas trocadas", descricao: "a altura e a largura da embalagem do SKU 700105 estão invertidas" }];

const limparNome = (t) => t.replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim().replace(/\.+$/, "");

export function montar({ nome, frase, uso }) {
  let pasta = null, bytes = null, titulos = [], imagem = null, salvando = false, pedido = 0, foraDaPasta = null, solto = false, baixado = false, nomeNoDocumento = null;
  const aviso = situacao(), estado = situacao();
  const nomeRel = el("input", { type: "text", placeholder: "Fornecedor ou processo", autocomplete: "off" }), titulo = el("input", { type: "text", placeholder: "Foto não corresponde ao produto", autocomplete: "off" });
  const descricao = el("textarea", { rows: 4, placeholder: "a foto enviada é de outro modelo" }), previa = el("p.suave"), lista = el("ol.lista-titulos"), semProblemas = el("p.suave", {}, "Nenhum problema ainda. Eles aparecem aqui na ordem do documento."), quadro = el("div.imagem", { tabIndex: 0, role: "button", "aria-label": "Colar ou escolher uma imagem" });
  const adicionarBt = botao("Adicionar problema", adicionar, "primario"), baixarBt = botao("Baixar documento", baixarDocumento), gravarBt = botao("Gravar na pasta", () => gravarSolto(true)), ondeSalva = el("p.suave");
  const nomeDoArquivo = () => `${limparNome(nomeRel.value) || "relatorio"}.docx`;

  // ---------------- imagem ----------------
  function mostrarImagem() {
    quadro.replaceChildren(...(imagem ? [el("img", { src: imagem.url, alt: "Imagem do problema" })] : [el("span", {}, "Cole um print com Ctrl + V, solte uma imagem ou clique para escolher")]));
    tirarBt.hidden = !imagem;
  }
  const tirarBt = botao("Tirar imagem", () => { if (imagem) URL.revokeObjectURL(imagem.url); imagem = null; mostrarImagem(); }, "leve");
  async function usarImagem(blob) {
    try {
      const b = await createImageBitmap(blob), tela2 = el("canvas", { width: b.width, height: b.height });
      tela2.getContext("2d").drawImage(b, 0, 0);
      const png = await new Promise((ok) => tela2.toBlob(ok, "image/png"));
      if (imagem) URL.revokeObjectURL(imagem.url);
      imagem = { dados: new Uint8Array(await png.arrayBuffer()), largura: b.width, altura: b.height, url: URL.createObjectURL(png) };
      mostrarImagem(); aviso.dizer("Imagem pronta para entrar no problema.", "ok");
    } catch { aviso.dizer("Não consegui abrir esta imagem. Use PNG, JPG ou WebP.", "erro"); }
  }
  const escolherImagem = () => { const i = el("input", { type: "file", accept: "image/*", onchange: () => i.files[0] && usarImagem(i.files[0]) }); i.click(); };
  quadro.addEventListener("click", escolherImagem);
  quadro.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolherImagem(); } });
  quadro.addEventListener("dragover", (e) => { e.preventDefault(); quadro.classList.add("sobre"); });
  quadro.addEventListener("dragleave", () => quadro.classList.remove("sobre"));
  quadro.addEventListener("drop", (e) => { e.preventDefault(); quadro.classList.remove("sobre"); const f = [...e.dataTransfer.files].find((x) => x.type.startsWith("image/")); if (f) usarImagem(f); else aviso.dizer("Solte uma imagem PNG, JPG ou WebP.", "alerta"); });
  document.addEventListener("paste", (e) => {
    if (!raiz.offsetParent) return;
    const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith("image/"));
    if (f) { e.preventDefault(); usarImagem(f); }
  });

  // ---------------- documento ----------------
  function mostrar() {
    lista.replaceChildren(...titulos.map((t) => el("li", {}, t)));
    lista.hidden = !titulos.length; semProblemas.hidden = !!titulos.length; baixarBt.hidden = !bytes; gravarBt.hidden = !(solto && pasta);
    previa.textContent = `No documento: "${abertura(titulos.length)} ${descricao.value.trim() || "(sua descrição)"}."`;
    desenhar();
  }
  descricao.addEventListener("input", mostrar);

  // o documento montado aqui aparece na tela como fica no Word
  const folha = el("div.folha-word"), comoFica = el("div.pilha", { hidden: true }, el("h3", {}, "Como fica no Word"), folha);
  let desenhado = null, urls = [];
  async function desenhar() {
    comoFica.hidden = !bytes || !nomeNoDocumento;
    if (comoFica.hidden || desenhado === bytes) return;
    const este = desenhado = bytes, partes = await lerParagrafos(este);
    if (este !== desenhado) return;
    urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
    folha.replaceChildren(...partes.map((p) => {
      if (p.linha) return el("hr");
      if (p.imagem) { const u = URL.createObjectURL(new Blob([p.imagem], { type: "image/png" })); urls.push(u); return el("img", { src: u, alt: "Imagem do problema" }); }
      return el("p" + (p.centro ? ".centro" : ""), { style: { fontSize: `${p.tamanho * 1.2}px`, fontWeight: p.negrito ? "700" : "400", color: p.cor ? `#${p.cor}` : "" } }, p.texto || "\u00a0");
    }));
  }
  async function baixarDocumento() {
    await acertarNome(); mostrar();
    const nomeDele = nomeDoArquivo(), foi = await baixar(new Blob([bytes], { type: TIPO_DOCX }), nomeDele);
    if (foi) { baixado = true; aviso.dizer(`${nomeDele} baixado.`, "ok"); }
    else aviso.dizer(`${nomeDele} não foi baixado. Clique em Baixar documento para tentar de novo.`, "alerta");
  }

  const ocupar = (sim) => { salvando = adicionarBt.disabled = nomeRel.readOnly = sim; };
  const naTela = () => `O documento desta tela tem ${plural(titulos.length, "problema", "problemas")}`;
  /** Pergunta antes de largar um documento que ainda não foi baixado nem gravado. */
  const podeLargar = async (titulo2) => !solto || baixado || perguntar("O documento desta tela ainda não foi baixado nem gravado. Se continuar, ele será perdido.", titulo2);
  let intocado = false;   // o exemplo está na tela e ninguém acrescentou nada nele
  function largar() { intocado = false; pedido++; bytes = null; titulos = []; foraDaPasta = null; solto = baixado = false; nomeNoDocumento = null; adicionarBt.disabled = false; }
  /** O nome no alto do documento acompanha o nome digitado. */
  async function acertarNome() {
    const nomeNovo = nomeRel.value.trim();
    if (!nomeNoDocumento || !limparNome(nomeNovo) || nomeNovo === nomeNoDocumento) return;
    bytes = await renomearRelatorio(bytes, nomeNoDocumento, nomeNovo); nomeNoDocumento = nomeNovo;
  }
  async function conferirVaga() { if (await pasta.existe(nomeDoArquivo())) throw new Error(`já existe ${nomeDoArquivo()} na pasta. Escolha outro nome para este documento`); }
  /** Leva para a pasta o documento que estava só nesta tela. */
  async function gravarSolto(pedidoDaPessoa) {
    if (!solto || !pasta || salvando) return;
    if (!limparNome(nomeRel.value)) { aviso.dizer("Escreva o nome do relatório para gravar na pasta.", "alerta"); if (pedidoDaPessoa) nomeRel.focus(); return; }
    ocupar(true);
    try {
      if (!await pedirEscrita(pasta)) throw new Error("o navegador não recebeu permissão para gravar na pasta");
      await conferirVaga(); await acertarNome();
      await pasta.gravar(nomeDoArquivo(), bytes);
      pedido++; solto = false; foraDaPasta = null; nomeNoDocumento = null;
      estado.dizer(""); aviso.dizer(`${nomeDoArquivo()} gravado na pasta, com ${plural(titulos.length, "problema", "problemas")}.`, "ok");
      listarPasta();
    } catch (e) { aviso.dizer(`O documento continua só nesta tela: ${e.message}.`, "erro"); }
    ocupar(false); mostrar();
  }

  /** Procura na pasta um relatório com o nome digitado. O documento solto continua aberto: só o nome dele muda. */
  async function conferirNome() {
    if (solto) {
      const vez = ++pedido, existe = pasta && limparNome(nomeRel.value) && await pasta.existe(nomeDoArquivo());
      if (vez !== pedido || !solto) return;
      estado.dizer(existe ? `Já existe ${nomeDoArquivo()} na pasta. Escolha outro nome para o documento desta tela.` : `${naTela()} e vai se chamar ${nomeDoArquivo()}.`, existe ? "alerta" : "ok");
      return;
    }
    const vez = ++pedido, escolhido = limparNome(nomeRel.value);
    if (foraDaPasta && limparNome(foraDaPasta.nome.replace(/\.docx$/i, "")) === escolhido) return;
    let achado = null, erro = "";
    if (pasta && escolhido) try { achado = new Uint8Array(await (await (await pasta.handle.getFileHandle(nomeDoArquivo())).getFile()).arrayBuffer()); } catch (e) { if (e.name !== "NotFoundError") erro = "Não consegui ler este arquivo. Libere a pasta de novo em Trocar pasta."; }
    if (vez !== pedido) return;
    let lidos = [];
    if (achado) try { lidos = await lerProblemas(achado); } catch (e) { erro = `${nomeDoArquivo()} já existe, mas ${e.message}. Escolha outro nome.`; }
    if (vez !== pedido) return;
    foraDaPasta = null; bytes = erro ? null : achado; titulos = lidos;
    adicionarBt.disabled = !!erro;
    estado.dizer(erro || (achado ? `Este relatório já existe na pasta, com ${plural(titulos.length, "problema", "problemas")}. Os novos entram no fim.` : escolhido ? "Relatório novo. O documento é criado quando você adicionar o primeiro problema." : ""), erro ? "erro" : achado ? "ok" : "");
    mostrar();
  }
  nomeRel.addEventListener("input", comPausa(conferirNome, 250));

  async function abrirExistente() {
    if (!await podeLargar("Abrir outro documento?")) return;
    const [a] = await escolherArquivos({ tipos: [".docx"], descricao: "Documento do Word" });
    if (!a) return;
    try {
      const dados = await bytesDe(a), lidos = await lerProblemas(dados);
      largar(); bytes = dados;
      if (a.handle) foraDaPasta = a; else solto = baixado = true;   // sem acesso ao arquivo, ele segue nesta tela
      titulos = lidos; nomeRel.value = a.nome.replace(/\.docx$/i, "");
      estado.dizer(`${a.nome} aberto, com ${plural(titulos.length, "problema", "problemas")}. ${a.handle ? "Os novos são gravados neste mesmo arquivo." : "Baixe o documento depois de adicionar os novos."}`, "ok");
      mostrar();
    } catch (e) { estado.dizer(`Não deu para abrir ${a.nome}: ${e.message}.`, "erro"); }
  }

  async function adicionar() {
    if (salvando) return;
    const falta = !limparNome(nomeRel.value) ? [nomeRel, "Escreva o nome do relatório."] : !titulo.value.trim() ? [titulo, "Escreva o título do problema."] : !descricao.value.trim() ? [descricao, "Escreva a descrição do problema."] : null;
    if (falta) { aviso.dizer(falta[1], "alerta"); falta[0].focus(); return; }
    await conferirNome();   // o nome pode ter acabado de mudar
    if (salvando || adicionarBt.disabled) return;
    ocupar(true);
    try {
      const destino = foraDaPasta?.handle || null, naPasta = !destino && pasta; let novo = false;
      if (naPasta && !await pedirEscrita(pasta)) throw new Error("o navegador não recebeu permissão para gravar na pasta");
      if (destino && await destino.requestPermission({ mode: "readwrite" }) !== "granted") throw new Error("o navegador não recebeu permissão para gravar no arquivo");
      // relê o arquivo antes de acrescentar, porque ele pode ter sido editado no Word nesse meio tempo
      if (destino) bytes = await bytesDe(foraDaPasta);
      else if (solto) { if (naPasta) await conferirVaga(); await acertarNome(); }
      else if (naPasta && await pasta.existe(nomeDoArquivo())) bytes = new Uint8Array(await (await (await pasta.handle.getFileHandle(nomeDoArquivo())).getFile()).arrayBuffer());
      else bytes = null;
      if (!bytes) { bytes = await novoRelatorio(nomeRel.value); novo = true; }
      const r = await acrescentarProblema(bytes, { titulo: titulo.value, descricao: descricao.value, imagem });
      if (destino) { const w = await destino.createWritable(); await w.write(r.bytes); await w.close(); } else if (naPasta) await pasta.gravar(nomeDoArquivo(), r.bytes);
      pedido++; bytes = r.bytes; titulos = r.titulos; intocado = false;
      if (destino || naPasta) { solto = false; nomeNoDocumento = null; } else { if (novo) nomeNoDocumento = nomeRel.value.trim(); solto = true; baixado = false; }
      titulo.value = descricao.value = ""; tirarBt.click(); estado.dizer(""); mostrar(); titulo.focus();
      aviso.dizer(destino || naPasta ? `Problema ${titulos.length} gravado em ${nomeDoArquivo()}.` : `Problema ${titulos.length} adicionado. Baixe o documento quando terminar.`, "ok");
      if (naPasta) listarPasta();
    } catch (e) { aviso.dizer(e.name === "NoModificationAllowedError" || e.name === "InvalidStateError" ? "O arquivo está aberto no Word. Feche e tente de novo." : `Não deu para gravar: ${e.message}.`, "erro"); }
    ocupar(false);
  }

  async function recomecar() {
    if (!await podeLargar("Começar outro relatório?")) return false;
    largar(); nomeRel.value = titulo.value = descricao.value = ""; tirarBt.click(); aviso.dizer(""); estado.dizer(""); mostrar();
    return true;
  }

  // ---------------- pasta ----------------
  const filtro = el("input", { type: "search", placeholder: "Filtrar pelo nome", "aria-label": "Filtrar relatórios", autocomplete: "off" }), avisoPasta = situacao();
  let arquivos = [];
  const tab = tabela({ vazio: "Nenhum relatório .docx nesta pasta.", colunas: [{ titulo: "Relatório", classe: "texto", valor: (a) => a.nome }, { titulo: "Modificado", classe: "junto", valor: (a) => a.quando, ver: (a) => dataHora(new Date(a.quando)) }, { titulo: "Tamanho", classe: "num", valor: (a) => a.tamanho, ver: (a) => tamanhoDe(a.tamanho) },
    { titulo: "Abrir", classe: "junto", valor: () => "", ver: (a) => el("span.linha", {}, botao("Continuar", async () => { if (!await podeLargar("Continuar outro relatório?")) return; largar(); nomeRel.value = a.nome.replace(/\.docx$/i, ""); conferirNome(); nomeRel.scrollIntoView({ block: "center" }); }, "pequeno"), botao("Baixar cópia", async () => baixar(await a.handle.getFile(), a.nome), "pequeno")) }] });
  const filtrar = () => { const f = filtro.value.trim().toLowerCase(), v = arquivos.filter((a) => a.nome.toLowerCase().includes(f)); tab.definir(v); avisoPasta.dizer(f ? `${v.length} de ${plural(arquivos.length, "relatório", "relatórios")}.` : `${plural(arquivos.length, "relatório", "relatórios")} em ${pasta.nome}.`); };
  filtro.addEventListener("input", filtrar);
  async function listarPasta() {
    try {
      const itens = (await pasta.listar()).filter((a) => /\.docx$/i.test(a.nome) && !a.nome.startsWith("~$"));
      arquivos = (await Promise.all(itens.map(async (a) => { const f = await a.obter(); return { nome: a.nome, handle: a.handle, quando: f.lastModified, tamanho: f.size }; }))).sort((a, b) => b.quando - a.quando);
      filtrar();
    } catch { avisoPasta.dizer("Não consegui ler a pasta. Escolha de novo.", "erro"); }
  }
  async function usarPasta(p) {
    if (intocado) await recomecar();   // o exemplo não vai para a pasta da pessoa
    pasta = p; quadroPasta.hidden = false; pastaBt.textContent = "Trocar pasta";
    ondeSalva.textContent = `Os relatórios são gravados na pasta ${p.nome}.`;
    await listarPasta();
    if (solto && !baixado) await gravarSolto(); else await conferirNome();
    mostrar();
  }
  const pastaBt = botao("Escolher pasta", async () => { const p = await escolherPasta({ gravar: true, id: "relatorios" }); if (p) { await gravar("relatorios.pasta", p.handle).catch(() => {}); usarPasta(p); } });
  const voltarBt = botao("Liberar a última pasta", async () => { const p = new Pasta({ handle: guardada, nome: guardada.name }); if (await pedirEscrita(p)) { voltarBt.hidden = true; usarPasta(p); } });
  let guardada = null;
  voltarBt.hidden = true; pastaBt.hidden = !podeGravarEmPasta;
  ondeSalva.textContent = podeGravarEmPasta ? "Sem pasta escolhida, o documento é baixado no fim. Com uma pasta, cada problema é gravado na hora." : "showDirectoryPicker" in window ? "O documento é baixado no fim. Nesta prévia o site não pode gravar em pastas." : "O documento é baixado no fim. Para gravar direto em uma pasta, use o Chrome ou o Edge no computador.";
  ler("relatorios.pasta").then(async (h) => { if (!h?.queryPermission || pasta) return; guardada = h; if (await h.queryPermission({ mode: "readwrite" }) === "granted") usarPasta(new Pasta({ handle: h, nome: h.name })); else { voltarBt.hidden = false; voltarBt.textContent = `Voltar para ${h.name}`; } }).catch(() => {});

  const quadroPasta = el("section.quadro.pilha", { hidden: true }, el("h2", {}, "Relatórios na pasta"), el("div.linha", {}, el("div.cresce", {}, filtro), botao("Atualizar", listarPasta)), avisoPasta.raiz, tab.raiz);
  async function exemplo() {
    if (!await recomecar()) return;
    ocupar(true);
    try {
      let feito = { bytes: await novoRelatorio("Exemplo Veltrano 48257") };
      for (const { print, ...p } of PROBLEMAS_DE_EXEMPLO) feito = await acrescentarProblema(feito.bytes, { ...p, imagem: print ? await printDeExemplo() : null });
      pedido++; ({ bytes, titulos } = feito);
      nomeRel.value = nomeNoDocumento = "Exemplo Veltrano 48257";
      solto = baixado = intocado = true;   // o exemplo pode ser largado sem perguntar
      estado.dizer("Este é o relatório de exemplo, com produtos inventados.");
      aviso.dizer("Exemplo pronto. Você pode baixar o documento ou adicionar mais um problema nele.", "ok");
    } catch (e) { aviso.dizer(`Não deu para montar o exemplo: ${e.message}.`, "erro"); }
    ocupar(false); mostrar();
  }
  const raiz = tela({ nome, frase, uso, aoExemplo: exemplo, passos: ["Dê um nome ao relatório. Se ele já existir na pasta, os problemas novos entram no fim do mesmo documento.", "Escreva o título e a descrição. O texto de abertura e o ponto final entram sozinhos.", "Cole um print, se tiver, e clique em Adicionar problema."] },
    el("div.linha", {}, pastaBt, voltarBt, botao("Abrir um .docx", abrirExistente), ondeSalva),
    el("div.dupla", {}, el("section.quadro.pilha", {}, el("h2", {}, "Problema"), campo("Nome do relatório", nomeRel), estado.raiz, campo("Título", titulo, "Vai em maiúsculas e negrito."), campo("Descrição", descricao), previa, quadro, el("div.linha", {}, adicionarBt, tirarBt), aviso.raiz),
      el("section.quadro.pilha", {}, el("h2", {}, "Neste relatório"), semProblemas, lista, el("div.linha", {}, gravarBt, baixarBt, botao("Começar outro", recomecar)), comoFica)), quadroPasta);
  addEventListener("beforeunload", (e) => { if (solto && !baixado) e.preventDefault(); });   // fechar a página também perderia o documento
  mostrarImagem(); mostrar();
  return { raiz, exemplo, comecar: async () => { if (!await ler("relatorios.pasta")) await exemplo(); } };
}
