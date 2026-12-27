// Marcas, categorias e textos inventados para mostrar as ferramentas funcionando. Nada aqui é de uma empresa real.
const comoCsv = (nomes) => [["ID", "NOME"], ...nomes.map((n, i) => [String(i + 1), n])];

export const MARCAS_DE_EXEMPLO = comoCsv(["VELTRANO", "AQUALUME", "BORELLI CASA", "NORDFIXA", "TERRAVIVA", "LUZARDO", "KASTORIN", "PRATIVO", "MONTELAR", "SERRALUX", "3V TOOLS", "DUOFERRO"]);
export const CATEGORIAS_DE_EXEMPLO = comoCsv(["Torneiras para Cozinha", "Torneiras para Banheiro", "Chuveiros e Duchas", "Pisos e Porcelanatos", "Tintas e Vernizes", "Furadeiras e Parafusadeiras", "Lavadoras de Alta Pressao", "Lampadas e Luminarias",
  "Tubos e Conexoes", "Portas e Janelas", "Cadeados e Fechaduras", "Mangueiras para Jardim", "Cubas e Pias", "Escadas", "Ralos e Sifoes"]);

export const EXEMPLO_NCM = ["84818019", "6907.21.00", "8467 21 00", "8516.10", "8539-52-00", "842430105"];
export const EXEMPLO_CEST = ["1007900", "10.030.00", "0800100", "21 124", "09.001.00", "210010012"];
