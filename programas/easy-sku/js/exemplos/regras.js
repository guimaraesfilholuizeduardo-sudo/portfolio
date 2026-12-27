// As regras usadas nas demonstrações, com os limites do cadastro e as listas inventadas.
import { MODELO_PADRAO } from "../nucleo/ficha.js";
import { MARCAS_DE_EXEMPLO, CATEGORIAS_DE_EXEMPLO } from "./listas.js";

export const regras = () => ({ limites: { longa: 70, curta: 40 }, acentos: "tirar", pontoNoNumero: false, marcaMaiuscula: true, medidaMinuscula: true, marcas: MARCAS_DE_EXEMPLO, categorias: CATEGORIAS_DE_EXEMPLO, modelo: MODELO_PADRAO });
