// Cria planilhas .xlsx: textos, números, fórmulas, cores, bordas, larguras, colunas ocultas, células mescladas, links entre guias, filtro, painel congelado e gráficos de barras.
//   criarXlsx([{ nome, linhas, larguras, alturas, ocultas, congelar, filtro, mesclas, links, semGrade, graficos }]) -> Promise<Uint8Array>
//   Célula: texto, número, null ou { v, f, e: { negrito, cor, tamanho, letra, fundo, borda, h, quebra, formato } }; f é a fórmula e v o resultado dela
//   ocultas: números das colunas; links: [["A1", "nome da guia"]]
//   Gráfico: { em: [coluna, linha], largura, altura (cm), titulo, tituloValores, tituloCategorias, deitado,
//              categorias: [coluna, de, ate], valores: [coluna, de, ate], nomeSerie: [coluna, linha], cor, contorno }   (tudo a partir de 1)
import { criarZip } from "./zip.js";
import { escapar, escaparAtributo } from "./xml.js";
import { letraDaColuna, numeroDaColuna } from "./livro.js";

const CABECA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const DESENHO = "http://schemas.openxmlformats.org/drawingml/2006";
const PACOTE = "http://schemas.openxmlformats.org/package/2006";

class Estilos {
  constructor() {
    this.fontes = ['<font><sz val="11"/><name val="Calibri"/></font>'];
    this.fundos = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    this.bordas = ["<border><left/><right/><top/><bottom/><diagonal/></border>"];
    this.xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
    this.formatos = [];
    this.feitos = new Map();
  }
  _pos(lista, xml) { const i = lista.indexOf(xml); return i < 0 ? lista.push(xml) - 1 : i; }
  numero(e) {
    if (!e) return 0;
    const chave = JSON.stringify(e);
    if (!this.feitos.has(chave)) {
      const fonte = this._pos(this.fontes, `<font>${e.negrito ? "<b/>" : ""}<sz val="${e.tamanho || 11}"/>${e.cor ? `<color rgb="FF${e.cor}"/>` : ""}<name val="${e.letra || "Calibri"}"/></font>`);
      const fundo = e.fundo ? this._pos(this.fundos, `<fill><patternFill patternType="solid"><fgColor rgb="FF${e.fundo}"/></patternFill></fill>`) : 0;
      const lado = (n) => `<${n} style="thin"><color rgb="FF${e.borda}"/></${n}>`;
      const borda = e.borda ? this._pos(this.bordas, `<border>${["left", "right", "top", "bottom"].map(lado).join("")}<diagonal/></border>`) : 0;
      this.feitos.set(chave, this.xfs.push(`<xf numFmtId="${e.formato ? 164 + this._pos(this.formatos, escaparAtributo(e.formato)) : 0}" fontId="${fonte}" fillId="${fundo}" borderId="${borda}" xfId="0" applyFont="1" applyFill="1" applyBorder="1"${e.formato ? ' applyNumberFormat="1"' : ""}` +
        (e.h || e.quebra ? ` applyAlignment="1"><alignment${e.h ? ` horizontal="${e.h}"` : ""} vertical="center"${e.quebra ? ' wrapText="1"' : ""}/></xf>` : "/>")) - 1);
    }
    return this.feitos.get(chave);
  }
  xml() {
    const lista = (nome, itens) => `<${nome} count="${itens.length}">${itens.join("")}</${nome}>`;
    return `${CABECA}<styleSheet xmlns="${MAIN}">${this.formatos.length ? lista("numFmts", this.formatos.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${f}"/>`)) : ""}${lista("fonts", this.fontes)}${lista("fills", this.fundos)}${lista("borders", this.bordas)}` +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      `${lista("cellXfs", this.xfs)}<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }
}

function celula(ref, c, estilos) {
  const { v, e, f } = c && typeof c === "object" ? c : { v: c }, s = estilos.numero(e), atrs = `r="${ref}"${s ? ` s="${s}"` : ""}`;
  if (f) return `<c ${atrs}${typeof v === "number" ? "" : ' t="str"'}><f>${escapar(f)}</f><v>${escapar(v)}</v></c>`;
  if (v === null || v === undefined || v === "") return s ? `<c ${atrs}/>` : "";
  return typeof v === "number" ? `<c ${atrs}><v>${v}</v></c>` : `<c ${atrs} t="inlineStr"><is><t xml:space="preserve">${escapar(v)}</t></is></c>`;
}

function folha(a, estilos, primeira) {
  const { linhas, larguras = [], alturas = {}, ocultas = [], congelar, filtro, mesclas = [], links = [], semGrade, graficos = [] } = a;
  const m = congelar && /^([A-Z]+)(\d+)$/.exec(congelar), y = m ? Number(m[2]) - 1 : 0, x = m ? numeroDaColuna(m[1]) - 1 : 0, canto = x && y ? "bottomRight" : x ? "topRight" : "bottomLeft";
  return `${CABECA}<worksheet xmlns="${MAIN}" xmlns:r="${REL}"><sheetViews><sheetView${semGrade ? ' showGridLines="0"' : ""}${primeira ? ' tabSelected="1"' : ""} workbookViewId="0">` +
    `${x || y ? `<pane${x ? ` xSplit="${x}"` : ""}${y ? ` ySplit="${y}"` : ""} topLeftCell="${congelar}" activePane="${canto}" state="frozen"/>` : ""}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15" customHeight="1"/>` +
    (larguras.length ? `<cols>${larguras.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}"${ocultas.includes(i + 1) ? ' hidden="1"' : ""} customWidth="1"/>`).join("")}</cols>` : "") +
    `<sheetData>${linhas.map((l, i) => (l?.length || alturas[i + 1] ? `<row r="${i + 1}"${alturas[i + 1] ? ` ht="${alturas[i + 1]}" customHeight="1"` : ""}>${Array.from(l || [], (c, j) => celula(letraDaColuna(j + 1) + (i + 1), c, estilos)).join("")}</row>` : "")).join("")}</sheetData>` +
    (filtro ? `<autoFilter ref="${filtro}"/>` : "") +
    (mesclas.length ? `<mergeCells count="${mesclas.length}">${mesclas.map((r) => `<mergeCell ref="${r}"/>`).join("")}</mergeCells>` : "") +
    (links.length ? `<hyperlinks>${links.map(([ref, guia]) => `<hyperlink ref="${ref}" location="'${escaparAtributo(guia.replace(/'/g, "''"))}'!A1" display="${escaparAtributo(guia)}"/>`).join("")}</hyperlinks>` : "") +
    (graficos.length ? '<drawing r:id="rId1"/>' : "") + "</worksheet>";
}

const EMU_POR_CM = 360000;
const ancora = (g, k) => `<xdr:oneCellAnchor><xdr:from><xdr:col>${g.em[0] - 1}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${g.em[1] - 1}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>` +
  `<xdr:ext cx="${Math.round(g.largura * EMU_POR_CM)}" cy="${Math.round(g.altura * EMU_POR_CM)}"/><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${k + 2}" name="Gráfico ${k + 1}" descr="${escaparAtributo(g.titulo)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>` +
  `<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${DESENHO}/chart"><c:chart xmlns:c="${DESENHO}/chart" r:id="rId${k + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor>`;

/** Intervalo inteiro entre as linhas do eixo, para no máximo umas 8 divisões. */
function passo(ler, [col, de, ate]) {
  let maior = 1;
  for (let i = de; i <= ate; i++) maior = Math.max(maior, ler(col, i) || 0);
  const base = 10 ** Math.floor(Math.log10(maior / 8));
  return Math.max(1, [1, 2, 5, 10].map((m) => m * base).find((v) => v >= maior / 8));
}

function grafico(g, aba) {
  const plano = `'${aba.nome.replace(/'/g, "''")}'!`, ler = (col, lin) => { const c = aba.linhas[lin - 1]?.[col - 1]; return c && typeof c === "object" ? c.v : c; };
  const faixa = ([col, de, ate]) => escapar(`${plano}$${letraDaColuna(col)}$${de}:$${letraDaColuna(col)}$${ate}`);
  const pontos = ([col, de, ate]) => { const n = ate - de + 1; return `<c:ptCount val="${n}"/>${Array.from({ length: n }, (_, i) => `<c:pt idx="${i}"><c:v>${escapar(ler(col, de + i) ?? "")}</c:v></c:pt>`).join("")}`; };
  const titulo = (t, tam) => `<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="${tam}" b="1"/></a:pPr><a:r><a:rPr lang="pt-BR" sz="${tam}" b="1"/><a:t>${escapar(t)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`;
  const [sc, sl] = g.nomeSerie, eixo = (id, cruza) => `<c:axId val="${id}"/><c:scaling><c:orientation val="${g.deitado && id === 10 ? "maxMin" : "minMax"}"/></c:scaling><c:delete val="0"/><c:axPos val="${(id === 10) === !!g.deitado ? "l" : "b"}"/>` +
    `${id === 20 ? "<c:majorGridlines><c:spPr><a:ln w=\"6350\"><a:solidFill><a:srgbClr val=\"D9DEE7\"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>" : ""}${titulo(id === 10 ? g.tituloCategorias : g.tituloValores, 1000)}<c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="${cruza}"/><c:crosses val="${g.deitado && id === 20 ? "max" : "autoZero"}"/>`;
  return `${CABECA}<c:chartSpace xmlns:c="${DESENHO}/chart" xmlns:a="${DESENHO}/main" xmlns:r="${REL}"><c:roundedCorners val="0"/><c:chart>${titulo(g.titulo, 1400)}<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>` +
    `<c:barChart><c:barDir val="${g.deitado ? "bar" : "col"}"/><c:grouping val="clustered"/><c:varyColors val="0"/><c:ser><c:idx val="0"/><c:order val="0"/>` +
    `<c:tx><c:strRef><c:f>${escapar(`${plano}$${letraDaColuna(sc)}$${sl}`)}</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${escapar(ler(sc, sl))}</c:v></c:pt></c:strCache></c:strRef></c:tx>` +
    `<c:spPr><a:solidFill><a:srgbClr val="${g.cor}"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="${g.contorno}"/></a:solidFill></a:ln></c:spPr><c:invertIfNegative val="0"/>` +
    `<c:dLbls><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>` +
    `<c:cat><c:strRef><c:f>${faixa(g.categorias)}</c:f><c:strCache>${pontos(g.categorias)}</c:strCache></c:strRef></c:cat><c:val><c:numRef><c:f>${faixa(g.valores)}</c:f><c:numCache><c:formatCode>General</c:formatCode>${pontos(g.valores)}</c:numCache></c:numRef></c:val></c:ser>` +
    `<c:gapWidth val="60"/><c:axId val="10"/><c:axId val="20"/></c:barChart><c:catAx>${eixo(10, 20)}<c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx><c:valAx>${eixo(20, 10)}<c:crossBetween val="between"/><c:majorUnit val="${passo(ler, g.valores)}"/></c:valAx></c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;
}

/** Nome de guia aceito pelo Excel e sem repetição. */
function nomesDeGuia(abas) {
  const usados = new Set();
  return abas.map(({ nome }) => {
    const base = nome.replace(/[\\/?*[\]:]/g, " ").slice(0, 31);
    let n = base;
    for (let k = 2; usados.has(n.toLowerCase()); k++) n = `${base.slice(0, 31 - ` (${k})`.length)} (${k})`;
    usados.add(n.toLowerCase());
    return n;
  });
}

export async function criarXlsx(abas) {
  const nomes = nomesDeGuia(abas), estilos = new Estilos(), extras = [], tipos = [];
  abas = abas.map((a, i) => ({ ...a, nome: nomes[i] }));
  const partes = abas.map((a, i) => folha(a, estilos, i === 0));
  const relacoes = (itens) => `${CABECA}<Relationships xmlns="${PACOTE}/relationships">${itens.map(([tipo, alvo], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${tipo}" Target="${alvo}"/>`).join("")}</Relationships>`;
  const tipo = (parte, t) => tipos.push(`<Override PartName="/${parte}" ContentType="application/vnd.openxmlformats-officedocument.${t}+xml"/>`);
  let nGraficos = 0;
  abas.forEach((a, i) => {
    tipo(`xl/worksheets/sheet${i + 1}.xml`, "spreadsheetml.worksheet");
    if (!a.graficos?.length) return;
    const primeiro = nGraficos + 1;
    nGraficos += a.graficos.length;
    extras.push({ nome: `xl/worksheets/_rels/sheet${i + 1}.xml.rels`, dados: relacoes([["drawing", `../drawings/drawing${i + 1}.xml`]]) },
      { nome: `xl/drawings/drawing${i + 1}.xml`, dados: `${CABECA}<xdr:wsDr xmlns:xdr="${DESENHO}/spreadsheetDrawing" xmlns:a="${DESENHO}/main" xmlns:r="${REL}">${a.graficos.map(ancora).join("")}</xdr:wsDr>` },
      { nome: `xl/drawings/_rels/drawing${i + 1}.xml.rels`, dados: relacoes(a.graficos.map((_, k) => ["chart", `../charts/chart${primeiro + k}.xml`])) },
      ...a.graficos.map((g, k) => ({ nome: `xl/charts/chart${primeiro + k}.xml`, dados: grafico(g, a) })));
    tipo(`xl/drawings/drawing${i + 1}.xml`, "drawing");
    a.graficos.forEach((_, k) => tipo(`xl/charts/chart${primeiro + k}.xml`, "drawingml.chart"));
  });
  tipo("xl/workbook.xml", "spreadsheetml.sheet.main");
  tipo("xl/styles.xml", "spreadsheetml.styles");
  const filtros = abas.map((a, i) => (a.filtro ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${escapar(a.nome.replace(/'/g, "''"))}'!${a.filtro.replace(/([A-Z]+)(\d+)/g, "$$$1$$$2")}</definedName>` : "")).join("");
  return criarZip([
    { nome: "[Content_Types].xml", dados: `${CABECA}<Types xmlns="${PACOTE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${tipos.join("")}</Types>` },
    { nome: "_rels/.rels", dados: relacoes([["officeDocument", "xl/workbook.xml"]]) },
    { nome: "xl/workbook.xml", dados: `${CABECA}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${abas.map((a, i) => `<sheet name="${escaparAtributo(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>${filtros ? `<definedNames>${filtros}</definedNames>` : ""}</workbook>` },
    { nome: "xl/_rels/workbook.xml.rels", dados: relacoes([...abas.map((_, i) => ["worksheet", `worksheets/sheet${i + 1}.xml`]), ["styles", "styles.xml"]]) },
    ...partes.map((dados, i) => ({ nome: `xl/worksheets/sheet${i + 1}.xml`, dados })),
    { nome: "xl/styles.xml", dados: estilos.xml() },
    ...extras,
  ]);
}

export const TIPO_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
