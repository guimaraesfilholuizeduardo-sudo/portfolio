// Padroniza descrições de produto: limpa, acha a marca, leva a marca ao final e encaixa no limite de letras.
// Mesma regra do programa em Python; testes/paridade compara as duas versões.
//
//   new MotorDescricao({ limite, modo: "maiusculas" | "titulo", abrevia, marcas, acentos: "tirar" | "manter", pontoNoNumero, marcaMaiuscula, medidaMinuscula })
//     pontoNoNumero: false deixa 2.5 como "2 5"; true mantém "2.5"      medidaMinuscula: no modo "titulo", 60X60Cm vira 60x60cm
//   motor.linha(texto, marcaDigitada, marcaDoLote) -> { texto, passou, limpou, cortou, marca }   cortou: perdeu palavras para caber
//   motor.lote(linhas, marcaDigitada)              -> { linhas: [...], marca }
//
// Palavra com número (1500, 750W) fica inteira ou sai inteira, e uma marca não é achada dentro de outro número (3K em 13K).
// Uma diferença de propósito, que os testes desligam para comparar com o programa:
//   manual = true   -> o Planilha Analyzer usa a mesma regra das abas de descrição. No programa ele tinha outra (manual = false).
import { strip, splitEspacos, titulo, corte, len, escaparRegex, isdigit, S } from "./py.js";

const PROIBIDOS = "%$#@)(_.;:?'\"*&¨+=§¹º]}°¢¬";
const RE_PROIBIDOS = new RegExp(`[\\-${escaparRegex(PROIBIDOS)}]`, "gu");
export const LISTA_PROIBIDOS = [..."%$#@)(-_.;:?'\"*&¨+=§¹º]}°¢¬"];

const LETRA = "A-ZÁÉÍÓÚÀÂÊÔÃÕÜÇ";
const TITULOS_DE_MARCA = ["nome", "name", "marca", "brand", "id", "codigo", "code"];
// em 1.500 e 110-220V o caractere do meio só vira espaço no fim: até lá o número é uma palavra só
const COLA = "\ue000", PONTO = "\ue001", RE_PONTO = /(?<=[0-9])\.(?=[0-9])/g, RE_NO_NUMERO = new RegExp(`(?<=[0-9])${RE_PROIBIDOS.source}(?=[0-9])`, "gu");
const RE_ESPACOS = new RegExp(`${S}{2,}`, "gu");

const RE_ABRE = new RegExp(`\\((?:${S}|[,;](?![0-9]))+`, "gu"), RE_FECHA = new RegExp(`(?:${S}|[,;])+\\)`, "gu"), RE_VAZIO = new RegExp(`${S}*\\(\\)`, "gu");
const RE_SINAL_SOLTO = new RegExp(`${S}+([,.;:])(?![0-9])`, "gu"), RE_VIRGULAS = new RegExp(`,(?:${S}*,)+`, "gu"), RE_SINAL_NO_COMECO = new RegExp(`^${S}*(?:[,.;:](?![0-9])${S}*)+`, "u");

// Medida: número com unidade ou "número X número". Colado em outra letra é modelo, não medida (K60X60). Ø e × não contam como letra.
const COLADO = "0-9A-Za-zÀ-ÖÙ-öù-ÿ", TAMANHO = "[0-9]+(?:[.,/][0-9]+)*(?: ?(?:(?:mm|cm|km|m)[23²³]?|mg|kg|g|ml|w|v|l))?";
const RE_MEDIDA = new RegExp(`(?<![${COLADO}])(?<![0-9][.,/])${TAMANHO}(?: ?x ?${TAMANHO})*(?![${COLADO}²³])`, "gi"), RE_UNIDADE_ALTA = /(?<![a-z])[wvl](?![a-z])/g;
// 3M pode ser a marca, 5G a rede e "2 M" o tamanho: só ficam em maiúsculas se vieram assim
const RE_DUVIDA = /^(?:3M|[2-5]G|[0-9]+(?:[.,/][0-9]+)* [MG])$/;
/** 60X60Cm vira 60x60cm. W, V e L ficam maiúsculos, e marca da lista não muda. "original": o texto antes das iniciais maiúsculas. */
export function medidasMinusculas(t, marcas = [], original = t) {
  const vieram = new Map();   // trecho -> como veio em cada vez que aparece, na ordem
  for (const m of splitEspacos(original).join(" ").match(RE_MEDIDA) || []) { const alta = m.toUpperCase(); vieram.set(alta, [...(vieram.get(alta) || []), m === alta]); }
  return t.replace(RE_MEDIDA, (m) => { const alta = m.toUpperCase(); return marcas.includes(alta) ? m : RE_DUVIDA.test(alta) && vieram.get(alta)?.shift() ? alta : m.toLowerCase().replace(RE_UNIDADE_ALTA, (u) => u.toUpperCase()); });
}

export const semAcento = (t) => t.normalize("NFD").replace(/(\p{L})\p{Mn}+/gu, "$1").normalize("NFC");

/** Marcas em maiúsculas, sem repetição, das mais longas para as mais curtas. linhas: o CSV inteiro. */
export function marcasDe(linhas, palavras = TITULOS_DE_MARCA) {
  const primeira = linhas.length && linhas[0].length ? strip(linhas[0][0]).toLowerCase() : "";
  if (palavras.some((p) => primeira.includes(p))) linhas = linhas.slice(1);
  const nomes = new Set(linhas.flat().map((c) => strip(c).toUpperCase()));
  return porTamanho([...nomes].filter((m) => len(m) >= 2 && ![...m].every(isdigit)));
}
const porTamanho = (marcas) => marcas.sort((a, b) => len(b) - len(a));

const temNumero = (t) => [...t].some(isdigit);

/** Tira as vogais de trás para frente, menos a primeira letra; se não bastar, corta. */
function abreviar(palavra, alvo) {
  const letras = Array.from(palavra);
  for (let i = letras.length - 1; i > 0 && letras.length > alvo; i--) if ("AEIOU".includes(letras[i].toUpperCase())) letras.splice(i, 1);
  return letras.slice(0, alvo).join("");
}

export class MotorDescricao {
  constructor({ limite, modo, abrevia, manual = true, marcas = [], acentos = "tirar", pontoNoNumero = false, marcaMaiuscula = true, medidaMinuscula = true }) {
    Object.assign(this, { limite, modo, abrevia, manual, pontoNoNumero, marcaMaiuscula, medidaMinuscula });
    this.acentos = modo === "maiusculas" ? acentos : "manter";
    this.padroes = new Map();
    const lidas = marcasDe(marcas, manual ? [...TITULOS_DE_MARCA, "descr"] : TITULOS_DE_MARCA);
    this.marcas = porTamanho([...new Set(lidas.map((m) => this._acento(m)))]);
    this.espacadas = manual ? this.marcas.filter((m) => splitEspacos(m).join(" ") !== m) : [];
  }

  /** Junta o acento que veio separado da letra (comum em texto copiado de PDF) e, se for o caso, tira. */
  _acento(t) { return this.acentos === "tirar" ? semAcento(t) : t.normalize("NFC"); }

  _padrao(marca) {
    let p = this.padroes.get(marca);
    if (!p) {
      const m = escaparRegex(marca), comNumero = [/^[0-9]/.test(marca), /[0-9]$/.test(marca)];
      // marca que começa ou termina com número não pode ser parte de outro número: 3K em 13K ou 1.3K, WK 50 em WK 500 ou WK 50.2
      const inteira = `(?<![${LETRA}${comNumero[0] ? `0-9${COLA}${PONTO}` : ""}])${comNumero[0] ? "(?<![0-9][.,])" : ""}${m}(?![${LETRA}${comNumero[1] ? `0-9${COLA}${PONTO}` : ""}])${comNumero[1] ? "(?![.,][0-9])" : ""}`;
      p = { inteira: new RegExp(inteira, "u"), tirar: [`${S}+${m}${S}+`, `^${m}${S}+`, `${S}+${m}$`, `^${m}$`, inteira].map((x) => new RegExp(x, "gu")) };
      this.padroes.set(marca, p);
    }
    return p;
  }

  _tirarMarca(texto, marca) {
    if (!texto.includes(marca)) return texto;
    const antes = texto;
    for (const re of this._padrao(marca).tirar) texto = texto.replace(re, " ");
    if (texto === antes) return strip(texto.replace(RE_ESPACOS, " "));
    // pontuação que sobrou em volta da marca: "fita 3K, dupla" não pode virar "fita , dupla"
    return strip(texto.replace(RE_ESPACOS, " ").replace(RE_ABRE, "(").replace(RE_FECHA, ")").replace(RE_VAZIO, "").replace(RE_SINAL_SOLTO, "$1").replace(RE_VIRGULAS, ",").replace(RE_SINAL_NO_COMECO, ""));
  }

  limpar(linha) {
    linha = this._acento(linha);
    if (this.modo === "maiusculas") {
      linha = linha.replace(/[\ue000\ue001]/g, " ");
      if (this.pontoNoNumero) linha = linha.replace(RE_PONTO, PONTO);
      linha = linha.replace(RE_NO_NUMERO, COLA).replace(RE_PROIBIDOS, " ").replace(/ {2,}/g, " ");
    }
    return strip(linha);
  }

  _marcasEm(texto) { return this.marcas.filter((m) => texto.includes(m) && this._padrao(m).inteira.test(texto)); }

  acharMarca(texto) {
    const achada = this.marcas.find((m) => texto.includes(m) && this._padrao(m).inteira.test(texto)) || null;
    // marca com espaço duplo na lista nunca bate com o texto já normalizado: compara palavra a palavra
    for (const m of this.espacadas) {
      if (` ${texto} `.includes(` ${splitEspacos(m).join(" ")} `)) {
        return !achada || this.marcas.indexOf(m) <= this.marcas.indexOf(achada) ? m : achada;
      }
    }
    return achada;
  }

  /** Corta no limite. Se o corte cair no meio de uma palavra com número, ela sai inteira. */
  _cortar(texto, tamanho) {
    let c = corte(texto, Math.max(0, tamanho));
    if (c === texto) return c;
    const inicio = c.lastIndexOf(" ") + 1, palavra = texto.slice(inicio).split(" ")[0];
    if (texto[c.length] !== " " && temNumero(palavra)) c = c.slice(0, inicio);
    return strip(c);
  }

  _encaixar(palavras, marca) {
    const juntar = (p, m) => [...p, m].join(" "), cabe = (t) => len(t) <= this.limite;
    let saida = juntar(palavras, marca);
    if (cabe(saida) || !this.abrevia) return saida;
    if (!temNumero(marca)) {
      for (let n = len(marca) - 1; n > 2; n--) {
        saida = juntar(palavras, corte(marca, n));
        if (cabe(saida)) return saida;
      }
      marca = corte(marca, 3);
    }
    palavras = [...palavras];
    for (let i = palavras.length - 1; i >= 0; i--) {
      if (temNumero(palavras[i])) continue;
      const excesso = len(juntar(palavras, marca)) - this.limite;
      palavras[i] = abreviar(palavras[i], Math.max(3, len(palavras[i]) - excesso));
      saida = juntar(palavras, marca);
      if (cabe(saida)) return saida;
    }
    const fim = this.limite - len(marca) - 1;
    const inteiro = palavras.join(" ");
    const tamanho = fim >= 0 ? fim : Math.max(0, len(inteiro) + fim);
    const comeco = this._cortar(inteiro, tamanho).replace(new RegExp(`${S}+$`, "u"), "");
    this.cortou = comeco !== inteiro;
    return this._cortar(`${comeco} ${marca}`, this.limite);
  }

  _caixa(texto, marca, original) {
    if (this.modo === "maiusculas") return texto.toUpperCase();
    const titular = (t) => (this.medidaMinuscula ? medidasMinusculas(titulo(t), this.marcas, original) : titulo(t));
    if (marca && texto.toUpperCase().endsWith(marca)) {
      const comeco = titular(strip(corte(texto, len(texto) - len(marca))));
      return strip(`${comeco} ${this.marcaMaiuscula ? marca : titulo(marca)}`);
    }
    return titular(texto);
  }

  linha(linha, digitada = "", doLote = null) {
    linha = strip(linha.normalize("NFC"));
    if (!linha) return { texto: "", passou: false, limpou: false, cortou: false, marca: null };
    this.cortou = false;
    const limpa = this.limpar(linha), limpou = limpa.replaceAll(PONTO, ".") !== linha;
    const texto = splitEspacos(limpa.toUpperCase()).join(" ");
    digitada = this._acento(strip(digitada).toUpperCase());
    const marca = this.acharMarca(texto) || digitada || doLote || null;
    let saida;
    if (marca) {
      saida = this._tirarMarca(texto, marca);
      if (this.manual) for (const outra of [...this._marcasEm(texto), digitada, doLote]) if (outra && outra !== marca) saida = this._tirarMarca(saida, outra);
      saida = this._caixa(this._encaixar(splitEspacos(saida), marca), marca, limpa);
    } else {
      const cabe = this.abrevia ? this._cortar(texto, this.limite) : texto;
      this.cortou = cabe !== texto;
      saida = this._caixa(cabe, "", limpa);
    }
    saida = strip(saida.replaceAll(COLA, " ").replaceAll(PONTO, "."));
    return { texto: saida, passou: len(saida) > this.limite, limpou, cortou: this.cortou, marca };
  }

  /** Sem marca digitada, a primeira encontrada no lote serve às linhas sem marca. */
  lote(linhas, digitada = "") {
    let marca = this._acento(strip(digitada).toUpperCase()) || null;
    for (const l of marca ? [] : linhas) {
      if (strip(l)) marca = this.acharMarca(splitEspacos(this.limpar(l).toUpperCase()).join(" "));
      if (marca) break;
    }
    return { linhas: linhas.map((l) => this.linha(l, digitada, marca)), marca };
  }
}
