// Configurações do Easy SKU: limites, regras, posições da ficha e as listas de marcas e categorias.
import { ler, gravar } from "./nucleo/guardado.js";
import { MODELO_PADRAO } from "./nucleo/ficha.js";
import { MARCAS_DE_EXEMPLO, CATEGORIAS_DE_EXEMPLO } from "./exemplos/listas.js";

const PADRAO = { limites: { longa: 70, curta: 40 }, acentos: "tirar", pontoNoNumero: false, marcaMaiuscula: true, medidaMinuscula: true, modelo: MODELO_PADRAO, listas: { marcas: null, categorias: null } };
const juntar = (salvo = {}) => ({ ...structuredClone(PADRAO), ...salvo, limites: { ...PADRAO.limites, ...salvo.limites }, listas: { ...PADRAO.listas, ...salvo.listas },
  modelo: { ...MODELO_PADRAO, ...salvo.modelo, colunas: { ...MODELO_PADRAO.colunas, ...salvo.modelo?.colunas } } });

export let config = juntar();
const ouvintes = new Set();
/** Avisa a ferramenta quando algo mudar nas Configurações. */
export const aoMudarConfig = (f) => { ouvintes.add(f); };

export async function carregarConfig() { config = juntar(await ler("config", {})); }
export async function mudarConfig(partes) {
  config = juntar({ ...config, ...partes });
  for (const f of ouvintes) f();
  await gravar("config", config);
}

const EXEMPLOS = { marcas: MARCAS_DE_EXEMPLO, categorias: CATEGORIAS_DE_EXEMPLO };
/** Lista em uso: a da pessoa ou, enquanto não houver uma, a de exemplo. { nome, linhas, exemplo } */
export const lista = (qual) => config.listas[qual] || { nome: "lista de exemplo", linhas: EXEMPLOS[qual], exemplo: true };
export const regras = () => ({ limites: config.limites, acentos: config.acentos, pontoNoNumero: config.pontoNoNumero, marcaMaiuscula: config.marcaMaiuscula, medidaMinuscula: config.medidaMinuscula, marcas: lista("marcas").linhas, categorias: lista("categorias").linhas, modelo: config.modelo });
