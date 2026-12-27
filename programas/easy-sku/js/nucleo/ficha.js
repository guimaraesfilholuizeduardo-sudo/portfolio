// Planilha Analyzer: lê as linhas de produto da ficha, calcula as correções e grava só as células corrigidas.
import { strip, len, splitEspacos } from "./py.js";
import { MotorDescricao, LISTA_PROIBIDOS, semAcento, medidasMinusculas } from "./descricoes.js";
import { formatarCodigo, REGRAS } from "./codigos.js";
import { abrirLivro, numeroDaColuna, letraDaColuna } from "./livro.js";
import { semControle } from "./xml.js";

export const CAMPOS = [
  { id: "longa", nome: "Longa", guia: "basicos" },
  { id: "curta", nome: "Curta", guia: "basicos" },
  { id: "ecommerce", nome: "E-commerce", guia: "ecommerce" },
  { id: "ncm", nome: "NCM", guia: "basicos" },
  { id: "cest", nome: "CEST", guia: "basicos" },
  { id: "categoria", nome: "Categoria", guia: "ecommerce" },
];

/** Onde cada campo fica. Cada empresa tem a sua ficha: tudo isto pode ser trocado nas Configurações.
 *  O mesmo produto pode estar em linhas diferentes nas duas guias: de é a primeira linha dos básicos e deEcommerce a do e-commerce. */
export const MODELO_PADRAO = {
  basicos: "Básicos", ecommerce: "E-commerce", de: 7, ate: 56, deEcommerce: 5,
  colunas: { sku: "B", marca: "N", longa: "E", curta: "L", ncm: "BG", cest: "BH", categoria: "H", ecommerce: "I" },
};

/** Linha do produto em cada guia, a partir da linha dele nos básicos. */
export const linhaNaGuia = (modelo, guia, linha) => (guia === "ecommerce" ? linha - modelo.de + modelo.deEcommerce : linha);

/** Guia com o nome procurado ou, se não houver, parecido nos 20 primeiros caracteres. */
export function acharGuia(guias, procurado) {
  const limpo = (t) => strip(t).toLowerCase(), alvo = limpo(procurado), inicio = (t) => t.slice(0, 20);
  if (!alvo) return null;
  return guias.find((g) => limpo(g.nome) === alvo)
    || guias.find((g) => limpo(g.nome).includes(inicio(alvo)) || (limpo(g.nome) && alvo.includes(inicio(limpo(g.nome))))) || null;
}

export async function lerFicha(livro, modelo) {
  const saida = { basicos: null, ecommerce: null, guias: {} };
  const colunas = Math.max(...Object.values(modelo.colunas).map(numeroDaColuna));
  for (const qual of ["basicos", "ecommerce"]) {
    const guia = acharGuia(livro.guias, modelo[qual]);
    saida.guias[qual] = guia;
    if (guia) saida[qual] = await livro.ler(guia, { de: linhaNaGuia(modelo, qual, modelo.de), ate: linhaNaGuia(modelo, qual, modelo.ate), colunas });
  }
  return saida;
}

const palavras = (t) => t.split(/[^\p{L}\p{N}_]+/u).filter((p) => len(p) >= 3).map((p) => p.toLowerCase());

/** Categoria com mais palavras em comum com a descrição; no empate, a primeira da lista. */
export function criarBuscaDeCategoria(linhas) {
  const categorias = linhas.slice(1).filter((l) => l.length >= 2).map((l) => [strip(l[1]), new Set(palavras(l[1]))]);
  return (texto) => {
    const conta = new Map();
    for (const p of palavras(texto)) conta.set(p, (conta.get(p) || 0) + 1);
    let melhor = "", pontos = 0;
    for (const [nome, dela] of categorias) {
      let n = 0;
      for (const p of dela) n += conta.get(p) || 0;
      if (n > pontos) { pontos = n; melhor = nome; }
    }
    return melhor;
  };
}

/** Motivos de uma descrição ter mudado, em frases curtas para a tela. */
export function notasDaDescricao(campo, antes, { texto, cortou, marca }, motor) {
  const notas = [], alto = antes.toUpperCase(), semSinal = (t) => new Set(splitEspacos(motor.limpar(t).replace(/[\ue000\ue001]/g, " ").toUpperCase()));
  if (campo === "ecommerce") {
    const medida = motor.medidaMinuscula ? medidasMinusculas(antes, motor.marcas) : antes;
    if (texto.toUpperCase() === alto ? texto !== medida : !medida.split(/\s+/).every((p) => texto.includes(p))) notas.push("Passou a ter iniciais maiúsculas.");
    if (medida !== antes) notas.push("As medidas ficaram em minúsculas.");
  } else {
    const sinais = [...new Set([...antes].filter((c) => LISTA_PROIBIDOS.includes(c) && !texto.includes(c)))];
    if (sinais.length) notas.push(`${sinais.length > 1 ? "Saíram os sinais proibidos" : "Saiu o sinal proibido"}: ${sinais.join(" ")}`);
    if (semAcento(antes) !== antes.normalize("NFC") && semAcento(texto) === texto) notas.push("Saíram os acentos.");
    if (antes !== alto) notas.push("Passou para maiúsculas.");
  }
  if (/\s{2,}/.test(antes)) notas.push("Saíram os espaços repetidos.");
  if (marca) {
    const m = motor.acentos === "tirar" ? semAcento(marca) : marca, a = motor.acentos === "tirar" ? semAcento(alto) : alto, inteira = texto.toUpperCase().endsWith(m);
    if (!inteira) notas.push(`A marca foi encurtada para caber em ${motor.limite} letras.`);
    else if (!a.includes(m)) notas.push("Ganhou a marca no final.");
    else if (!a.endsWith(m)) notas.push("A marca foi para o final.");
    const palavras = semSinal(antes), dela = new Set(splitEspacos(m));
    if (motor.abrevia && splitEspacos(inteira ? texto.toUpperCase().slice(0, -m.length) : texto.toUpperCase().replace(/\S+$/, "")).some((p) => !palavras.has(p) && !dela.has(p))) notas.push(`Palavras encurtadas para caber em ${motor.limite} letras.`);
  }
  if (cortou) notas.push(`Perdeu palavras do final para caber em ${motor.limite} letras: confira.`);
  return notas.length ? notas : ["Ajustada ao padrão."];
}

export class Conferente {
  constructor({ modelo = MODELO_PADRAO, marcas = [], categorias = [], limites = { longa: 70, curta: 40 }, ...regras }) {
    const motor = (limite, modo) => new MotorDescricao({ limite, modo, abrevia: modo === "maiusculas", marcas, ...regras });
    this.modelo = modelo;
    this.motores = { longa: motor(limites.longa, "maiusculas"), curta: motor(limites.curta, "maiusculas"), ecommerce: motor(9999, "titulo") };
    this.categoria = criarBuscaDeCategoria(categorias);
  }

  _corrigir(campo, texto, marca) {
    if (!texto) return texto;
    if (this.motores[campo]) {
      const r = this.motores[campo].linha(texto, marca);
      if (r.cortou) this.cortadas.push(campo);
      if (r.texto !== texto) this.notas[campo] = notasDaDescricao(campo, texto, r, this.motores[campo]);
      return r.texto;
    }
    const tipo = campo.toUpperCase(), r = formatarCodigo(texto, tipo), certo = REGRAS[tipo].digitos, tem = texto.replace(/\P{Nd}/gu, "").length;
    if (r.tipo === "erro") this.notas[campo] = [`Tem ${tem} ${tem === 1 ? "dígito" : "dígitos"}, e o ${tipo} tem ${certo}. O programa marca o erro e não muda a célula: é preciso conferir o código.`];
    else if (r.texto && r.texto !== texto) this.notas[campo] = ["Os pontos foram para o lugar certo."];
    return r.texto.replace("  [", " [");
  }

  /** Resultado da linha ou null se ela estiver vazia. ligados: Set com os campos a corrigir. */
  linha(ficha, numero, ligados) {
    const ler = (campo, guia) => {
      const t = strip(ficha[guia]?.get(linhaNaGuia(this.modelo, guia, numero))?.[numeroDaColuna(this.modelo.colunas[campo]) - 1]?.texto || "");
      return ["nan", "none"].includes(t.toLowerCase()) ? "" : t;
    };
    const sku = ler("sku", "basicos"), marca = ler("marca", "basicos").toUpperCase();
    const antes = Object.fromEntries(CAMPOS.map((c) => [c.id, ler(c.id, c.guia)]));
    if (!sku && !CAMPOS.some((c) => c.id !== "categoria" && antes[c.id])) return null;
    this.cortadas = []; this.notas = {};
    const depois = Object.fromEntries(CAMPOS.map(({ id }) => [id, ligados.has(id) && id !== "categoria" ? this._corrigir(id, antes[id], marca) : antes[id]]));
    if (ligados.has("categoria") && !antes.categoria) {
      depois.categoria = this.categoria(antes.ecommerce);
      if (depois.categoria) this.notas.categoria = ["Estava vazia. O programa achou a categoria pelas palavras da descrição do e-commerce."];
    }
    return { linha: numero, sku, marca, antes, depois, cortadas: this.cortadas, notas: this.notas,
      erro: depois.ncm.includes("!!") || depois.cest.includes("!!"),
      categoriaNova: depois.categoria !== antes.categoria,
      mudou: CAMPOS.some((c) => depois[c.id] !== antes[c.id]),
      semCategoria: !!antes.ecommerce && !antes.categoria };
  }
}

/** Map(guia -> Map("linha,coluna" -> texto)) do que deve ser gravado. Código com erro fica como estava. */
export function correcoes(resultados, ligados, ficha, modelo) {
  const saida = new Map();
  for (const r of resultados) for (const { id, guia } of CAMPOS) {
    const texto = semControle(r.depois[id]);
    if (!ligados.has(id) || !texto || texto === r.antes[id] || !ficha.guias[guia] || ((id === "ncm" || id === "cest") && texto.includes("!!"))) continue;
    if (!saida.has(ficha.guias[guia])) saida.set(ficha.guias[guia], new Map());
    saida.get(ficha.guias[guia]).set(`${linhaNaGuia(modelo, guia, r.linha)},${numeroDaColuna(modelo.colunas[id])}`, texto);
  }
  return saida;
}

/** Relê o arquivo pronto e devolve as células que não ficaram com o texto pedido: ["Básicos!E7"]. */
export async function conferirGravacao(bytes, trocas) {
  const livro = await abrirLivro(bytes);
  const diferentes = [];
  for (const [guia, celulas] of trocas) {
    const lugares = [...celulas].map(([lugar, texto]) => [...lugar.split(",").map(Number), texto]), nova = livro.guias.find((g) => g.parte === guia.parte);
    const linhas = nova ? await livro.ler(nova, { de: Math.min(...lugares.map((l) => l[0])), ate: Math.max(...lugares.map((l) => l[0])), colunas: Math.max(...lugares.map((l) => l[1])) }) : new Map();
    for (const [linha, coluna, texto] of lugares) if (linhas.get(linha)?.[coluna - 1]?.texto !== texto) diferentes.push(`${guia.nome}!${letraDaColuna(coluna)}${linha}`);
  }
  return diferentes;
}

/** Situação de cada linha e o antes e depois de cada campo, para o relatório em CSV. */
export const TITULOS_DO_RELATORIO = ["LINHA", "SKU", "MARCA", "STATUS", ...CAMPOS.flatMap((c) => [`${c.nome.toUpperCase()}_ORIGINAL`, `${c.nome.toUpperCase()}_CORRIGIDA`])];
export const linhasDoRelatorio = (resultados) => resultados.map((r) => [r.linha, r.sku, r.marca, r.erro ? "ERRO" : r.mudou ? "CORRIGIDO" : "OK", ...CAMPOS.flatMap(({ id }) => [r.antes[id], r.depois[id]])]);
