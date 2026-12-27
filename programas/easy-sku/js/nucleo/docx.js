// Relatório de erros em Word: cria o documento e acrescenta problemas a um .docx existente, sem mexer no resto dele.
import { abrirZip, criarZip } from "./zip.js";
import { escapar, escaparAtributo, elementos, elemento, relacoes, simplificar, desfazer } from "./xml.js";
import { ddmmaaaa, iso } from "./datas.js";
import { strip } from "./py.js";

const CABECA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main", OD = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACOTE = "http://schemas.openxmlformats.org/package/2006", DESENHO = "http://schemas.openxmlformats.org/drawingml/2006";
export const TIPO_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const LARGURA = 5.5 * 914400, ALTURA_MAXIMA = 8 * 914400;   // em EMU; a página útil tem 9 polegadas de altura

const paragrafo = (texto, { tamanho = 11, negrito, centro, cor } = {}) => `<w:p>${centro ? '<w:pPr><w:jc w:val="center"/></w:pPr>' : ""}` +
  `<w:r><w:rPr>${negrito ? "<w:b/>" : ""}${cor ? `<w:color w:val="${cor}"/>` : ""}<w:sz w:val="${tamanho * 2}"/></w:rPr>` +
  `${String(texto).split(/\r?\n/).map((l) => `<w:t xml:space="preserve">${escapar(l)}</w:t>`).join("<w:br/>")}</w:r></w:p>`;

export const abertura = (posicao) => (posicao ? "Também foi identificado que" : "Identificamos que");

/** Documento sem problemas: título, nome do relatório, data e uma linha. */
export async function novoRelatorio(nome, hoje = new Date()) {
  const corpo = paragrafo("RELATÓRIO DE ERROS DE CADASTRO", { tamanho: 14, negrito: true, centro: true }) +
    paragrafo(strip(nome).toUpperCase(), { tamanho: 13, negrito: true, centro: true }) +
    paragrafo(`Data: ${ddmmaaaa(iso(hoje))}`, { tamanho: 10, centro: true, cor: "707070" }) +
    '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="888888"/></w:pBdr></w:pPr></w:p><w:p/>';
  const margem = 'w:top="1440" w:right="1728" w:bottom="1440" w:left="1728" w:header="720" w:footer="720" w:gutter="0"';
  return criarZip([
    { nome: "[Content_Types].xml", dados: `${CABECA}<Types xmlns="${PACOTE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${TIPO_DOCX}.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>` },
    { nome: "_rels/.rels", dados: `${CABECA}<Relationships xmlns="${PACOTE}/relationships"><Relationship Id="rId1" Type="${OD}/officeDocument" Target="word/document.xml"/></Relationships>` },
    { nome: "word/document.xml", dados: `${CABECA}<w:document xmlns:w="${W}" xmlns:r="${OD}"><w:body>${corpo}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar ${margem}/></w:sectPr></w:body></w:document>` },
    { nome: "word/_rels/document.xml.rels", dados: `${CABECA}<Relationships xmlns="${PACOTE}/relationships"><Relationship Id="rId1" Type="${OD}/styles" Target="styles.xml"/></Relationships>` },
    { nome: "word/styles.xml", dados: `${CABECA}<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>` },
  ]);
}

/** Troca o nome no alto de um relatório criado por novoRelatorio(). */
export async function renomearRelatorio(bytes, antigo, novo) {
  const { zip, parte, xml } = await abrirDocumento(bytes), texto = (n) => `<w:t xml:space="preserve">${escapar(strip(n).toUpperCase())}</w:t>`;
  return zip.regravar(new Map([[parte, new TextEncoder().encode(xml.replace(texto(antigo), () => texto(novo)))]]));
}

async function abrirDocumento(bytes) {
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error("não é um arquivo .docx sem senha");
  const zip = abrirZip(bytes);
  const parte = [...(await relacoes(zip, "")).values()].find((r) => r.tipo === "officeDocument")?.alvo;
  if (!parte || !zip.tem(parte)) throw new Error("não é um documento do Word");
  const xml = await zip.texto(parte);
  if (!xml.includes(`xmlns:w="${W}"`)) throw new Error("o Word salvou este arquivo em um formato que não dá para alterar aqui");
  return { zip, parte, xml };
}

const ligado = (rPr) => { const b = elemento(rPr, "b"); return !!b && !["0", "false", "off"].includes(b.atributos["w:val"]); };

/** Títulos dos problemas do documento: parágrafos em maiúsculas e negrito, fora do cabeçalho centralizado. */
function titulosDo(xml) {
  const titulos = [];
  for (const { dentro } of elementos(simplificar(xml).replace(/<mc:AlternateContent[\s\S]*?<\/mc:AlternateContent>/g, ""), "p")) {
    if (elemento(dentro, "jc")?.atributos["w:val"] === "center") continue;
    const trecho = elemento(dentro.replace(/<w:pPr[\s\S]*?<\/w:pPr>/, ""), "r");
    const texto = strip([...elementos(dentro, "t")].map((t) => desfazer(t.dentro)).join(""));
    if (texto.length >= 2 && texto === texto.toUpperCase() && trecho && ligado(elemento(trecho.dentro, "rPr")?.dentro || "")) titulos.push(texto);
  }
  return titulos;
}

/** Os parágrafos do documento, para mostrar na tela como ele fica: [{ texto, negrito, centro, tamanho, cor, imagem }]. imagem: bytes do PNG. */
export async function lerParagrafos(bytes) {
  const { zip, parte, xml } = await abrirDocumento(bytes), limpo = simplificar(xml), rels = await relacoes(zip, parte), saida = [];
  for (const { dentro } of elementos(limpo, "p")) {
    const rPr = elemento(dentro.replace(/<w:pPr[\s\S]*?<\/w:pPr>/, ""), "rPr")?.dentro || "", alvo = rels.get(/r:embed="([^"]+)"/.exec(dentro)?.[1])?.alvo;
    saida.push({ texto: [...elementos(dentro, "t")].map((t) => desfazer(t.dentro)).join("\n"), negrito: ligado(rPr), centro: elemento(dentro, "jc")?.atributos["w:val"] === "center", linha: /<w:pBdr/.test(dentro),
      tamanho: Number(elemento(rPr, "sz")?.atributos["w:val"] || 22) / 2, cor: elemento(rPr, "color")?.atributos["w:val"], imagem: alvo && zip.tem(alvo) ? await zip.dados(alvo) : null });
  }
  return saida;
}

export const lerProblemas = async (bytes) => titulosDo((await abrirDocumento(bytes)).xml);

const figura = (id, rid, l, a) => `<w:p><w:r><w:drawing><wp:inline xmlns:wp="${DESENHO}/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${l}" cy="${a}"/><wp:docPr id="${id}" name="Imagem ${id}"/>` +
  `<a:graphic xmlns:a="${DESENHO}/main"><a:graphicData uri="${DESENHO}/picture"><pic:pic xmlns:pic="${DESENHO}/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="Imagem ${id}"/><pic:cNvPicPr/></pic:nvPicPr>` +
  `<pic:blipFill><a:blip xmlns:r="${OD}" r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${l}" cy="${a}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;

/** Acrescenta um problema no fim do documento. imagem: { dados (PNG), largura, altura } ou null. Devolve { bytes, titulos }. */
export async function acrescentarProblema(bytes, { titulo, descricao, imagem = null }) {
  const { zip, parte, xml } = await abrirDocumento(bytes), titulos = titulosDo(xml);
  const trocas = new Map(), novos = new Map(), codificar = (t) => new TextEncoder().encode(t);
  let corpo = (titulos.length ? "<w:p/>" : "") + paragrafo(strip(titulo).toUpperCase(), { negrito: true }) + paragrafo(`${abertura(titulos.length)} ${strip(descricao)}.`);
  if (imagem) {
    const corte = parte.lastIndexOf("/") + 1, pasta = parte.slice(0, corte), nomeRel = `${pasta}_rels/${parte.slice(corte)}.rels`;
    let n = 1;
    while (zip.tem(`${pasta}media/problema${n}.png`)) n++;
    novos.set(`${pasta}media/problema${n}.png`, imagem.dados);
    const existentes = await relacoes(zip, parte);
    let r = 1;
    while (existentes.has(`rIdP${r}`)) r++;
    const relacao = `<Relationship xmlns="${PACOTE}/relationships" Id="rIdP${r}" Type="${OD}/image" Target="media/problema${n}.png"/>`;
    if (zip.tem(nomeRel)) trocas.set(nomeRel, codificar((await zip.texto(nomeRel)).replace(/<\/((?:\w+:)?)Relationships>|(<(?:\w+:)?Relationships[^>]*)\/>/, (tudo, _, vazio) => (vazio ? `${vazio}>${relacao}</${/<([\w:]+)/.exec(vazio)[1]}>` : relacao + tudo))));
    else novos.set(nomeRel, codificar(`${CABECA}<Relationships xmlns="${PACOTE}/relationships">${relacao}</Relationships>`));
    const tipos = await zip.texto("[Content_Types].xml");
    if (!/Extension\s*=\s*["']png["']/i.test(tipos)) trocas.set("[Content_Types].xml", codificar(tipos.replace(/(<(?:\w+:)?Types\b[^>]*>)/, `$1<Default xmlns="${PACOTE}/content-types" Extension="png" ContentType="${escaparAtributo("image/png")}"/>`)));
    const ids = [...xml.matchAll(/<(?:\w+:)?docPr\b[^>]*?\bid="(\d+)"/g)].map((m) => Number(m[1]));
    const escala = Math.min(LARGURA / imagem.largura, ALTURA_MAXIMA / imagem.altura);
    corpo += figura(Math.max(0, ...ids) + 1, `rIdP${r}`, Math.round(imagem.largura * escala), Math.round(imagem.altura * escala));
  }
  const fim = xml.lastIndexOf("</w:body>"), secao = xml.lastIndexOf("<w:sectPr", fim);
  if (fim < 0) throw new Error("não é um documento do Word");
  // a seção final do documento vem depois do último parágrafo, da última tabela e do último bloco
  const depoisDoTexto = Math.max(...["</w:p>", "<w:p/>", "</w:tbl>", "</w:sdt>"].map((t) => xml.lastIndexOf(t, fim)));
  const onde = secao > depoisDoTexto ? secao : fim;
  trocas.set(parte, codificar(xml.slice(0, onde) + corpo + xml.slice(onde)));
  return { bytes: await zip.regravar(trocas, novos), titulos: [...titulos, strip(titulo).toUpperCase()] };
}
