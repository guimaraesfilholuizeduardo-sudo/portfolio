// Compara as regras em JavaScript com as respostas do programa em Python guardadas em testes/casos.
import { readFileSync } from "node:fs";
import { lerCsv } from "../../js/nucleo/csv.js";
import { MotorDescricao } from "../../js/nucleo/descricoes.js";
import { formatarCodigo } from "../../js/nucleo/codigos.js";
import { buscarRegistros } from "../../js/nucleo/consulta.js";

const casos = (n) => JSON.parse(readFileSync(new URL(`../casos/${n}.json`, import.meta.url)));
const marcas = lerCsv(readFileSync(new URL("../casos/marcas.csv", import.meta.url)));

export default function (conferir) {
  const motores = new Map();
  for (const c of casos("descricoes")) {
    const chave = [c.limite, c.modo, c.abrevia, c.manual, !!c.keep_number_dot, c.lower_measures !== false].join();
    if (!motores.has(chave)) {
      motores.set(chave, new MotorDescricao({ limite: c.limite, modo: c.modo === "upper" ? "maiusculas" : "titulo", abrevia: c.abrevia, manual: c.manual, pontoNoNumero: !!c.keep_number_dot, marcas, marcaMaiuscula: c.manual, medidaMinuscula: c.lower_measures !== false }));
    }
    const r = motores.get(chave).linha(c.texto, c.marca);
    conferir("descrições", [r.texto, r.passou, r.limpou, r.cortou], [...c.esperado, c.cortou ?? r.cortou], JSON.stringify([c.texto, c.marca, chave]));
  }
  for (const c of casos("codigos")) for (const tipo of ["ncm", "cest"]) {
    conferir("códigos", formatarCodigo(c.texto, tipo.toUpperCase()).texto.replace("  [", " ["), c[tipo], c.texto);
  }
  const linhas = [["1", "Super Tinta"], ["2", "Tinta"], ["3", "Extintas"], ["4", "Cola", "tinta velha"], ["5", "Fita"]];
  conferir("consulta", buscarRegistros(linhas, " TINTA ").map((l) => l[0]), ["2", "1", "3", "4"]);

  // o que o site faz de propósito diferente do programa
  const longa = new MotorDescricao({ limite: 70, modo: "maiusculas", abrevia: true, marcas });
  conferir("acentos", longa.linha("Cerâmica elétrica, pressão e aço são jucá").texto, "CERAMICA ELETRICA, PRESSAO E ACO SAO JUCA");
  const mantem = new MotorDescricao({ limite: 70, modo: "maiusculas", abrevia: true, marcas, acentos: "manter" });
  conferir("acentos", mantem.linha("Cerâmica (nova) são jucá").texto, "CERÂMICA NOVA SÃO JUCÁ");
  const curta = new MotorDescricao({ limite: 40, modo: "maiusculas", abrevia: true, marcas: [["x"], ["3V TOOLS"], ["VELTRANO"]] });
  conferir("números inteiros", curta.linha("Lavadora de alta pressão 1500 PSI com mangueira Veltrano").texto.includes("1500 PSI"), true);
  conferir("números inteiros", curta.linha("Furadeira de impacto 750W 220V com maleta 3V Tools").texto, "FURADR DE IMP 750W 220V COM MLT 3V TOOLS");
  const semMarca = curta.linha("Lavadora de alta pressao profissional 1500 PSI");
  conferir("números inteiros", [semMarca.texto, semMarca.cortou], ["LAVADORA DE ALTA PRESSAO PROFISSIONAL", true]);
  conferir("números inteiros", [curta.linha("Lavadora de alta pressao residencial K1500").texto, curta.linha("Lavadora de alta pressao residencial 12").texto], ["LAVADORA DE ALTA PRESSAO RESIDENCIAL", "LAVADORA DE ALTA PRESSAO RESIDENCIAL 12"]);
  conferir("número com ponto", ["Lavadora de alta pressao profissional 1.500 PSI", "Lavadora de alta pressao profi 1.500 PSI", "Lavadora de alta pressao profission 2.5", "Lavadora de alta pressao profissio 10,5"].map((t) => curta.linha(t).texto),
    ["LAVADORA DE ALTA PRESSAO PROFISSIONAL", "LAVADORA DE ALTA PRESSAO PROFI 1 500 PSI", "LAVADORA DE ALTA PRESSAO PROFISSION 2 5", "LAVADORA DE ALTA PRESSAO PROFISSIO 10,5"]);
  for (let n = 10; n < 70; n++) for (const marca of ["", " Veltrano"]) {
    const t = new MotorDescricao({ limite: n, modo: "maiusculas", abrevia: true, marcas: [["x"], ["VELTRANO"]] }).linha(`Motor 1.500.000 giros 2.5 polegadas 10,5 metros 110-220V 750W${marca}`).texto;
    conferir("número com ponto", [t.length <= n, t.replace("1 500 000", "").replace("2 5", "").replace("10,5", "").replace("750W", "").replace("110 220V", "").match(/\d/)], [true, null], `${n} ${t}`);
  }
  const comPonto = new MotorDescricao({ limite: 40, modo: "maiusculas", abrevia: true, marcas: [["x"], ["3K"]], pontoNoNumero: true });
  conferir("ponto mantido", ["cabo 2.5mm preto", "Lavadora de alta pressao profissional 1.500 PSI", "fita. 1.3K 3K (azul)", "tomada 110-220V 10.5"].map((t) => comPonto.linha(t).texto), ["CABO 2.5MM PRETO", "LAVADORA DE ALTA PRESSAO PROFISSIONAL", "FITA 1.3K AZUL 3K", "TOMADA 110 220V 10.5"]);
  conferir("pontuação da marca", ["fita 3K, dupla", "a, 3K, b", "3K, fita", "fita, 3K"].map((t) => comPonto.linha(t).texto), ["FITA, DUPLA 3K", "A, B 3K", "FITA 3K", "FITA, 3K"]);
  const lojaMarca = new MotorDescricao({ limite: 9999, modo: "titulo", abrevia: false, marcas: [["x"], ["3K"]] });
  conferir("parêntese da marca", ["fita (3K), dupla", "fita (3K nova)", "(3K) fita", "fita (nova, 3K)", "fita () azul", "tubo (,5 mm) 3K", "tubo (3K, ,5 mm)"].map((t) => lojaMarca.linha(t).texto), ["Fita, Dupla 3K", "Fita (Nova) 3K", "Fita 3K", "Fita (Nova) 3K", "Fita () Azul", "Tubo (,5 mm) 3K", "Tubo (,5 mm) 3K"]);
  conferir("medidas", ["piso 60X60CM", "piso 60 x 60 cm", "fita 3M", "furadeira 750w 220v", "modelo k60x60", "roteador 5G", "ø20mm 1/2x3/4", "lixa 10 módulos", "tubo 2,5m x 3m"].map((t) => lojaMarca.linha(t).texto), ["Piso 60x60cm", "Piso 60 x 60 cm", "Fita 3M", "Furadeira 750W 220V", "Modelo K60X60", "Roteador 5G", "Ø20mm 1/2x3/4", "Lixa 10 Módulos", "Tubo 2,5m x 3m"]);
  conferir("medidas: como veio", ["Mangueira 3m", "Fita 3M", "Cola 5g", "Roteador 5G", "Tamanho 2 M", "tubo 2 m", "SACO 500 G", "TUBO 20M", "LONA 3 M X 5 M", "fita 3M rolo 3m"].map((t) => lojaMarca.linha(t).texto), ["Mangueira 3m", "Fita 3M", "Cola 5g", "Roteador 5G", "Tamanho 2 M", "Tubo 2 m", "Saco 500 G", "Tubo 20m", "Lona 3 m x 5 m", "Fita 3M Rolo 3m"]);
  conferir("medidas", new MotorDescricao({ limite: 9999, modo: "titulo", abrevia: false, medidaMinuscula: false }).linha("piso 60x60cm").texto, "Piso 60X60Cm");
  conferir("ponto mantido", [comPonto.linha("cabo 2.5mm").limpou, longa.linha("cabo 2.5mm").limpou, longa.linha("cabo 2.5mm").texto], [false, true, "CABO 2 5MM"]);
  conferir("corte avisado", [curta.linha("Torneira de cozinha").cortou, curta.linha("Lavadora de alta pressão 1500 PSI com mangueira Veltrano").cortou], [false, false]);
  for (let n = 10; n < 60; n++) {
    const solta = new MotorDescricao({ limite: n, modo: "maiusculas", abrevia: true, marcas: [["x"]] }).linha("Kit 1500 parafusos K12345 cabeca 6789 chata 750W").texto;
    conferir("números inteiros", [solta.length <= n, solta.split(" ").filter((p) => /\d/.test(p)).every((p) => ["1500", "K12345", "6789", "750W"].includes(p))], [true, true], `${n} ${solta}`);
    const texto = new MotorDescricao({ limite: n, modo: "maiusculas", abrevia: true, marcas: [["x"], ["VELTRANO"]] }).linha("Kit 1500 parafusos 12345 cabeca 6789 chata 750W Veltrano").texto;
    conferir("números inteiros", [texto.length <= n, (texto.match(/\d+/g) || []).every((x) => ["1500", "12345", "6789", "750"].includes(x))], [true, true], `${n} ${texto}`);
  }
  const loja = new MotorDescricao({ limite: 9999, modo: "titulo", abrevia: false, marcas });
  conferir("acento separado da letra", loja.linha("Conexão água são jucá".normalize("NFD")).texto, loja.linha("Conexão água são jucá").texto);
}
