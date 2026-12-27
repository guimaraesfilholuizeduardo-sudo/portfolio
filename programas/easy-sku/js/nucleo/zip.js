// Lê, monta e regrava arquivos .zip (é o formato do .xlsx e do .docx) sem bibliotecas externas.
//   abrirZip(bytes)              -> { nomes, tem(nome), texto(nome), dados(nome) }
//   zip.regravar(trocas, novos)  -> Uint8Array   Map(nome -> bytes). O que não foi trocado é copiado byte a byte.
//   criarZip([{ nome, dados }])  -> Uint8Array
import { naMoldura, pedirParaBaixar } from "./moldura.js";

const TABELA_CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABELA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

const passar = async (bytes, fluxo) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(fluxo)).arrayBuffer());
const codificar = (t) => new TextEncoder().encode(t);

function juntar(partes) {
  const saida = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let pos = 0;
  for (const p of partes) { saida.set(p, pos); pos += p.length; }
  return saida;
}

function registro(tamanho, campos) {
  const v = new DataView(new ArrayBuffer(tamanho));
  for (const [pos, bytes, valor] of campos) v[bytes === 2 ? "setUint16" : "setUint32"](pos, valor, true);
  return new Uint8Array(v.buffer);
}

function dataDos(d = new Date()) {
  return [(d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()];
}

async function entrada(nome, dados, base = {}) {
  const apertado = await passar(dados, new CompressionStream("deflate-raw")), menor = apertado.length < dados.length;
  const [hora, dia] = dataDos();
  return { nome: codificar(nome), utf8: 0x0800, hora, dia, extra: new Uint8Array(), nota: new Uint8Array(), interno: 0, externo: 0, versao: 20, ...base,
    metodo: menor ? 8 : 0, crc: crc32(dados), bruto: menor ? apertado : dados, tamanho: dados.length };
}

function escrever(entradas, nota = new Uint8Array()) {
  const partes = [], central = [];
  let pos = 0;
  for (const e of entradas) {
    const comum = (i) => [[i, 2, e.utf8], [i + 2, 2, e.metodo], [i + 4, 2, e.hora], [i + 6, 2, e.dia], [i + 8, 4, e.crc], [i + 12, 4, e.bruto.length], [i + 16, 4, e.tamanho], [i + 20, 2, e.nome.length]];
    partes.push(registro(30, [[0, 4, 0x04034b50], [4, 2, 20], ...comum(6)]), e.nome, e.bruto);
    central.push(registro(46, [[0, 4, 0x02014b50], [4, 2, e.versao], [6, 2, 20], ...comum(8), [30, 2, e.extra.length], [32, 2, e.nota.length],
      [36, 2, e.interno], [38, 4, e.externo], [42, 4, pos]]), e.nome, e.extra, e.nota);
    pos += 30 + e.nome.length + e.bruto.length;
  }
  if (pos > 0xfffffffe || entradas.length > 0xfffe) throw new Error("o arquivo é grande demais para o navegador");
  const tamCentral = central.reduce((n, p) => n + p.length, 0);
  return juntar([...partes, ...central, registro(22, [[0, 4, 0x06054b50], [8, 2, entradas.length], [10, 2, entradas.length], [12, 4, tamCentral], [16, 4, pos], [20, 2, nota.length]]), nota]);
}

export async function criarZip(itens) {
  return escrever(await Promise.all(itens.map((i) => entrada(i.nome, typeof i.dados === "string" ? codificar(i.dados) : i.dados))));
}

export function abrirZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), danificado = () => new Error("o arquivo está incompleto ou danificado");
  let fim = bytes.length - 22;
  while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
  if (fim < 0) throw danificado();
  const total = v.getUint16(fim + 10, true), entradas = [], por = new Map();
  try {
    let p = v.getUint32(fim + 16, true);
    for (let i = 0; i < total; i++) {
      if (v.getUint32(p, true) !== 0x02014b50) throw danificado();
      const [nNome, nExtra, nNota] = [28, 30, 32].map((k) => v.getUint16(p + k, true));
      const nome = bytes.subarray(p + 46, p + 46 + nNome), extra = bytes.subarray(p + 46 + nNome, p + 46 + nNome + nExtra);
      const campos = [24, 20, 42].map((k) => v.getUint32(p + k, true));   // tamanho, tamanho apertado, posição
      const outros = [];
      for (let k = 0; k + 4 <= nExtra;) {                                  // ZIP64: os números grandes ficam no campo extra
        const id = extra[k] | (extra[k + 1] << 8), n = extra[k + 2] | (extra[k + 3] << 8);
        if (id === 1) {
          let q = p + 46 + nNome + k + 4;
          campos.forEach((c, j) => { if (c === 0xffffffff) { campos[j] = Number(v.getBigUint64(q, true)); q += 8; } });
        } else outros.push(extra.subarray(k, k + 4 + n));
        k += 4 + n;
      }
      const [tamanho, apertado, local] = campos;
      const inicio = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      if (inicio + apertado > bytes.length) throw danificado();
      const e = { nome, extra: juntar(outros), nota: bytes.subarray(p + 46 + nNome + nExtra, p + 46 + nNome + nExtra + nNota), tamanho,
        bruto: bytes.subarray(inicio, inicio + apertado), utf8: v.getUint16(p + 8, true) & ~0x0008, metodo: v.getUint16(p + 10, true),
        hora: v.getUint16(p + 12, true), dia: v.getUint16(p + 14, true), crc: v.getUint32(p + 16, true),
        interno: v.getUint16(p + 36, true), externo: v.getUint32(p + 38, true), versao: v.getUint16(p + 4, true) };
      entradas.push(e);
      por.set(new TextDecoder().decode(nome), e);
      p += 46 + nNome + nExtra + nNota;
    }
  } catch (e) { throw e instanceof RangeError ? danificado() : e; }
  const achar = (nome) => por.get(nome) || por.get([...por.keys()].find((n) => n.toLowerCase() === nome.toLowerCase()));
  const zip = {
    nomes: [...por.keys()],
    tem: (nome) => !!achar(nome),
    async dados(nome) {
      const e = achar(nome);
      if (!e) throw new Error(`falta uma parte do arquivo (${nome})`);
      if (e.utf8 & 1) throw new Error("o arquivo tem senha");
      if (e.metodo !== 0 && e.metodo !== 8) throw new Error("o arquivo usa uma compactação que o navegador não abre");
      const d = e.metodo ? await passar(e.bruto, new DecompressionStream("deflate-raw")).catch(() => { throw danificado(); }) : e.bruto;
      if (crc32(d) !== e.crc) throw danificado();
      return d;
    },
    async texto(nome) {
      const d = await zip.dados(nome);
      return new TextDecoder(d[0] === 0xff && d[1] === 0xfe ? "utf-16le" : "utf-8").decode(d);
    },
    async regravar(trocas = new Map(), novos = new Map()) {
      const feitas = new Set();
      const saida = await Promise.all(entradas.map(async (e) => {
        const nome = new TextDecoder().decode(e.nome), troca = [...trocas.keys()].find((n) => n.toLowerCase() === nome.toLowerCase());
        if (troca === undefined) return e;
        feitas.add(troca);
        const { extra, nota, interno, externo, versao, hora, dia, utf8 } = e;
        return entrada(nome, trocas.get(troca), { nome: e.nome, extra, nota, interno, externo, versao, hora, dia, utf8 });
      }));
      if (feitas.size !== trocas.size) throw new Error("uma parte do arquivo não foi encontrada; nada foi gravado");
      for (const [nome, dados] of novos) saida.push(await entrada(nome, dados));
      return escrever(saida, bytes.subarray(fim + 22, fim + 22 + v.getUint16(fim + 20, true)));
    },
  };
  return zip;
}

/** Baixa um Blob com o nome dado (vai para a pasta Downloads do navegador). Devolve false se o arquivo não foi baixado: só diga "baixado" depois de esperar. */
export async function baixar(blob, nome) {
  if (naMoldura) return pedirParaBaixar(blob, nome);
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = nome;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
