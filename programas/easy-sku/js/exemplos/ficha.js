// Ficha de cadastro de exemplo: as quatro guias, os títulos e as posições de uma ficha de verdade, com produtos, empresa e códigos de barras inventados.
// Os códigos de barras começam com 2, faixa que não é usada por nenhum produto do varejo.
import { criarXlsx } from "../nucleo/xlsx.js";
import { letraDaColuna as letra } from "../nucleo/livro.js";

export const GUIAS = { menu: "MENU", empresa: "INFORMAÇÕES DA EMPRESA", basicos: "BÁSICOS, FISCAIS, COMERCIAIS", ecommerce: "DADOS E-COMMERCE E APRESENTAÇÃO" };
const LINHA_BASICOS = 7, LINHA_ECOMMERCE = 5, LINHAS_EM_BRANCO = 6;
const AZUL = "1F3F8F", VERMELHO = "B3261E", CINZA = "6B7280", GRAFITE = "17213B", OBRIGATORIO = "FDFBDB", OPCIONAL = "E8F3E1", BORDA = "C9CED8";
const UNIDADES = { PC: "Peça", CX: "Caixa", M2: "Metro quadrado", LT: "Lata" }, ESTADOS = ["SP", "RJ", "MG", "BA"];

/* Cada produto traz os erros que chegavam do fornecedor: acento, parênteses, texto longo demais, marca fora do lugar, código sem ponto ou com dígito a mais, categoria vazia. */
export const PRODUTOS = [
  { marca: "AQUALUME", linha: "Riviera", longa: "Torneira gourmet para cozinha, bica móvel (cromada)", curta: "Torneira gourmet bica móvel cromada", site: "TORNEIRA GOURMET PARA COZINHA BICA MÓVEL CROMADA", ncm: "84818019", cest: "1007900", categoria: "",
    etiqueta: "TORNEIRA GOURMET CROMADA", un: "PC", compra: "CX", minimo: 6, peso: [1.1, 1.32], medidas: [42, 24, 7], mercado: ["BANHO E COZINHA", "METAIS", "TORNEIRAS", "COZINHA"], modal: "01 - Leve", garantia: 60, ipi: 0.0325, preco: 189.9,
    chave: "Torneira", material: "Metal", cor: "Cromado", acabamento: "Polido", detalhe: "Bica móvel com giro de 360 graus e arejador que economiza água.", contem: "Torneira, flexível e porca de fixação", cuidado: "Limpar com pano macio, sem produto abrasivo" },
  { marca: "TERRAVIVA", linha: "Areia", longa: "Porcelanato acetinado 60x60cm - bege & cinza", curta: "Porcelanato 60x60 bege", site: "Porcelanato Terraviva acetinado  60x60cm bege e cinza", ncm: "6907.21.00", cest: "10.030.00", categoria: "Pisos e Porcelanatos",
    etiqueta: "PORCELANATO 60X60 BEGE", un: "M2", compra: "CX", minimo: 1.44, peso: [21.5, 22.1], medidas: [61, 61, 4], mercado: ["PISOS E REVESTIMENTOS", "PORCELANATOS", "ACETINADO", "60X60"], modal: "02 - Pesado", garantia: 60, ipi: 0, preco: 54.9,
    chave: "Porcelanato", material: "Porcelana", cor: "Bege", acabamento: "Acetinado", detalhe: "Peça retificada para área interna, com variação suave de tonalidade.", contem: "4 peças por caixa", cuidado: "Usar argamassa indicada para porcelanato" },
  { marca: "3V TOOLS", linha: "Pro", longa: "Furadeira de impacto 750W 220V com maleta e 13 acessórios para concreto, madeira e metal", curta: "Furadeira de impacto 750W 220V com maleta", site: "furadeira de impacto 750w 220v com maleta e acessórios", ncm: "8467 21 00", cest: "0800100", categoria: "",
    etiqueta: "FURADEIRA IMPACTO 750W 220V", un: "PC", compra: "CX", minimo: 4, peso: [2.4, 3.1], medidas: [30, 34, 11], mercado: ["FERRAMENTAS", "ELÉTRICAS", "FURADEIRAS", "IMPACTO"], modal: "01 - Leve", garantia: 12, ipi: 0.052, preco: 239,
    chave: "Furadeira", material: "Plástico e metal", cor: "Amarelo", acabamento: "Fosco", detalhe: "Velocidade variável e reversão, com empunhadura lateral.", contem: "Furadeira, maleta e 13 acessórios", cuidado: "Usar óculos de proteção" },
  { marca: "VELTRANO", linha: "Vapor", longa: "CHUVEIRO ELETRONICO MULTITEMPERATURAS 5500W 127V VELTRANO", curta: "CHUVEIRO ELETRONICO 5500W 127V VELTRANO", site: "Chuveiro Eletronico Multitemperaturas 5500W 127V VELTRANO", ncm: "8516.10.00", cest: "21.001.00", categoria: "Chuveiros e Duchas",
    etiqueta: "CHUVEIRO 5500W 127V", un: "PC", compra: "CX", minimo: 12, peso: [0.45, 0.6], medidas: [28, 21, 12], mercado: ["BANHO E COZINHA", "CHUVEIROS", "ELETRÔNICOS", "127V"], modal: "01 - Leve", garantia: 12, ipi: 0, preco: 129.9,
    chave: "Chuveiro", material: "Plástico", cor: "Branco", acabamento: "Liso", detalhe: "Ajuste gradual da temperatura com a água ligada.", contem: "Chuveiro, cano e desviador", cuidado: "Instalar com o disjuntor desligado" },
  { marca: "SERRALUX", linha: "Essencial", longa: "Lâmpada LED bulbo 9W E27 6500K", curta: "Lâmpada LED 9W E27", site: "Lampada LED bulbo 9W", ncm: "853952", cest: "09.001.00", categoria: "",
    etiqueta: "LAMPADA LED 9W E27", un: "PC", compra: "CX", minimo: 50, peso: [0.04, 0.06], medidas: [11, 6, 6], mercado: ["ILUMINAÇÃO", "LÂMPADAS", "LED", "BULBO"], modal: "09 - Frágil", garantia: 24, ipi: 0.0975, preco: 9.9,
    chave: "Lâmpada", material: "Plástico e alumínio", cor: "Branco", acabamento: "Fosco", detalhe: "Luz branca fria, com fluxo de 810 lúmens.", contem: "1 lâmpada", cuidado: "Não usar com dimmer" },
  { marca: "VELTRANO", linha: "Jato", longa: "Lavadora de alta pressão 1500 PSI: mangueira de 5m, pistola e aplicador", curta: "Lavadora de alta pressão 1500 PSI com mangueira", site: "lavadora de alta pressão 1500 psi", ncm: "842430105", cest: "2100100", categoria: "",
    etiqueta: "LAVADORA 1500 PSI", un: "PC", compra: "PC", minimo: 1, peso: [5.6, 6.8], medidas: [48, 30, 27], mercado: ["JARDIM E LIMPEZA", "LAVADORAS", "ALTA PRESSÃO", "RESIDENCIAL"], modal: "02 - Pesado", garantia: 12, ipi: 0.065, preco: 459,
    chave: "Lavadora", material: "Plástico e metal", cor: "Preto", acabamento: "Fosco", detalhe: "Desliga sozinha quando o gatilho é solto.", contem: "Lavadora, mangueira de 5 m, pistola e aplicador", cuidado: "Não apontar o jato para pessoas" },
  { marca: "MONTELAR", linha: "Firme", longa: "Escada de alumínio 5 degraus", curta: "Escada alumínio 5 degraus", site: "", ncm: "76169900", cest: "", categoria: "",
    etiqueta: "ESCADA ALUMINIO 5 DEGRAUS", un: "PC", compra: "PC", minimo: 2, peso: [3.2, 3.4], medidas: [165, 46, 12], mercado: ["ORGANIZAÇÃO", "ESCADAS", "ALUMÍNIO", "DOMÉSTICA"], modal: "02 - Pesado", garantia: 6, ipi: 0.0325, preco: 149,
    chave: "Escada", material: "Alumínio", cor: "Prata", acabamento: "Natural", detalhe: "Degraus antiderrapantes e trava de segurança. Suporta 120 kg.", contem: "1 escada", cuidado: "Apoiar em piso firme e nivelado" },
  { marca: "KASTORIN", linha: "Rende Mais", longa: "Kastorin tinta acrílica fosca 18L; branco neve @ interior/exterior", curta: "Kastorin tinta acrílica 18L branco neve", site: "Tinta Acrílica Fosca KASTORIN 18L branco neve", ncm: "3209.10.10", cest: "2400100", categoria: "",
    etiqueta: "TINTA ACRILICA 18L BRANCO", un: "LT", compra: "LT", minimo: 1, peso: [24.8, 25.9], medidas: [35, 28, 28], mercado: ["TINTAS", "ACRÍLICAS", "FOSCA", "18 L"], modal: "03 - Químico", garantia: 36, ipi: 0.0325, preco: 279,
    chave: "Tinta", material: "Resina acrílica", cor: "Branco", acabamento: "Fosco", detalhe: "Cobre bem em duas demãos e tem baixo odor.", contem: "1 lata de 18 L", cuidado: "Manter longe do fogo e de crianças" },
  { marca: "NORDFIXA", linha: "Verde", longa: "Mangueira flexível  para jardim  20m com esguicho e  engates", curta: "Mangueira jardim  20m c/ esguicho", site: "Mangueira para jardim flexível 20m com esguicho", ncm: "39173900", cest: "10.006.00", categoria: "",
    etiqueta: "MANGUEIRA JARDIM 20M", un: "PC", compra: "CX", minimo: 5, peso: [2.1, 2.2], medidas: [32, 32, 9], mercado: ["JARDIM E LIMPEZA", "IRRIGAÇÃO", "MANGUEIRAS", "20 M"], modal: "01 - Leve", garantia: 3, ipi: 0.0325, preco: 69.9,
    chave: "Mangueira", material: "PVC", cor: "Verde", acabamento: "Liso", detalhe: "Três camadas, resistente a dobras.", contem: "Mangueira, esguicho e engates", cuidado: "Guardar enrolada e à sombra" },
  { marca: "BORELLI CASA", linha: "Louça Fina", longa: "Cuba de apoio Borelli Casa retangular 45x32cm #branca", curta: "Cuba apoio Borelli Casa 45x32 branca", site: "cuba de apoio retangular borelli casa 45x32cm branca", ncm: "69101000", cest: "10.027.00", categoria: "",
    etiqueta: "CUBA APOIO 45X32 BRANCA", un: "PC", compra: "PC", minimo: 2, peso: [7.4, 8.2], medidas: [16, 50, 37], mercado: ["BANHO E COZINHA", "LOUÇAS", "CUBAS", "APOIO"], modal: "09 - Frágil", garantia: 120, ipi: 0, preco: 219,
    chave: "Cuba", material: "Cerâmica", cor: "Branco", acabamento: "Esmaltado", detalhe: "Fácil de limpar e sem saída de água extra.", contem: "1 cuba", cuidado: "Não usar esponja de aço" },
];
const EMPRESA = [["Cadastro", "Distribuidora Modelo"], ["CNPJ da Empresa:", "00.000.000/0000-00"], ["Código no Sistema:", 900100], ["Razão Social:", "Distribuidora Modelo de Materiais Ltda."], ["Atividade Econômica:", "Comércio atacadista"], ["Optante pelo Simples?", "NÃO"], null, null,
  ["Contato Comercial:", "Marina Exemplo"], ["Telefone:", "(00) 5555-0101"], ["E-mail:", "comercial@example.com"], null, ["Contato Fiscal:", "Otávio Exemplo"], ["Telefone:", "(00) 5555-0102"], ["E-mail:", "fiscal@example.com"], null, ["Contato SAC", "Lia Exemplo"], ["Telefone:", "(00) 5555-0103"], ["E-mail:", "sac@example.com"]];

/** Código de barras com dígito verificador certo, na faixa 200, reservada para uso interno das lojas. */
function ean(i) {
  const n = `20000${7010100 + i * 7}`;
  return n + ((10 - ([...n].reduce((s, d, k) => s + d * (k % 2 ? 3 : 1), 0) % 10)) % 10);
}
const conta = (f, v) => ({ f, v }), arredondar = (n) => Math.round(n * 1e6) / 1e6;

/* Colunas: [título, largura, valor(produto, linha, posição), { cor, oculta, opcional }]. A ordem é a da ficha: a primeira é a coluna A. */
const vaga = (oculta) => ["", 1.6, null, { cor: null, oculta }];
const numeroDeLetras = (coluna, campo) => (p, l) => conta(`LEN(${coluna}${l})`, p[campo].length);
const BASICOS = [
  ["IT", 4.5, (p, l, i) => String(i + 1).padStart(2, "0")], ["Cód. Interno", 12, (p, l, i) => 700101 + i], ["EAN 13/UPC (CÓD. BARRA)", 17, (p, l, i) => ean(i)], ["Cód. Interno do Fornecedor", 16, (p, l, i) => `FX-${1040 + i * 3}`],
  ["Descrição Detalhada", 78, (p) => p.longa], ["Descrição com Iniciais Maiúsculas", 40, null, { oculta: true }], ["Nº de Caract. na Desc.", 8, numeroDeLetras("E", "longa")], ["Descrição da Etiqueta", 34, (p) => p.etiqueta], ["Nº de Caract. na Desc.", 8, numeroDeLetras("H", "etiqueta")], vaga(true), vaga(true),
  ["Descrição Curta", 52, (p) => p.curta], ["Nº de Caract. na Desc.", 8, numeroDeLetras("L", "curta")], ["Marca de Exposição", 18, (p) => p.marca], ["Nome da Linha", 14, (p) => p.linha],
  ["Unidade de Venda (UMB)", 6, (p) => p.un, { junta: 2 }], ["", 14, (p) => UNIDADES[p.un]], ["Unidade de Movimentação (UMM)", 6, (p) => p.un, { junta: 2 }], ["", 14, (p) => UNIDADES[p.un]], ["Quantidade de UMB p/ UMM", 7, () => 1, { junta: 2 }], ["", 8, (p) => `${p.un}/${p.un}`],
  ["Unidade de Compra (UMC)", 6, (p) => p.compra, { junta: 2 }], ["", 11, (p) => UNIDADES[p.compra]], ["Mínimo de Compra", 8, (p) => p.minimo, { junta: 2 }], ["", 8, (p) => `${p.un}/${p.compra}`],
  ["Peso Líquido Unitário", 9, (p) => p.peso[0], { junta: 2 }], ["", 8, (p) => `KG /${p.un}`], ["Peso Bruto Unitário", 9, (p) => p.peso[1], { junta: 2 }], ["", 8, (p) => `KG /${p.un}`],
  ["Peso Líquido (KG/UMM)", 9, null, { oculta: true }], vaga(true), ["Peso Bruto (KG/UMM)", 9, null, { oculta: true }], vaga(true),
  ["Peso Líquido (KG/UMC)", 9, (p, l) => conta(`Z${l}*X${l}`, arredondar(p.peso[0] * p.minimo)), { junta: 2 }], ["", 8, (p) => `KG /${p.compra}`], ["Peso Bruto (KG/UMC)", 9, (p, l) => conta(`AB${l}*X${l}`, arredondar(p.peso[1] * p.minimo)), { junta: 2 }], ["", 8, (p) => `KG /${p.compra}`],
  ["Altura (cm)", 9, (p) => p.medidas[0], { grupo: ["UNITÁRIO", 3] }], ["Comprimento / Largura (cm)", 13, (p) => p.medidas[1]], ["Profundidade / Espessura (cm)", 13, (p) => p.medidas[2]],
  ["Volume Cúbico Unitário (cm3)", 12, (p) => `cm3 p/ ${p.un}`, { junta: 2 }], ["", 12, (p, l) => conta(`AL${l}*AM${l}*AN${l}`, volume(p))], ["Volume da Embalagem Mínima de Compra (cm3)", 18, (p) => `${p.compra} com ${String(p.minimo).replace(".", ",")} ${p.un}`, { junta: 2 }], ["", 12, (p, l) => conta(`AP${l}*X${l}`, arredondar(volume(p) * p.minimo))],
  ["Chefe de Mercado", 24, (p) => p.mercado[0]], ["Divisão", 18, (p) => p.mercado[1]], ["Família", 18, (p) => p.mercado[2]], ["Segmento", 16, (p) => p.mercado[3]], ["Estrutura no Sistema", 13, (p, l, i) => 90100100 + i * 101],
  ["Modal (E-commerce)", 14, (p) => p.modal], ["Tipo de Exposição", 10, () => "A"], ["Prazo de Validade do Produto (dias)", 14, () => "Indeterminado"], ["Certificação INMETRO", 13, (p) => (/^8[45]/.test(p.ncm) ? "SIM" : "NÃO")], ["Garantia do Fornecedor (meses)", 13, (p) => p.garantia],
  ["Confere caracteres (detalhada)", 12, null, { oculta: true }], ["Confere caracteres (etiqueta)", 12, null, { oculta: true }], ["Confere caracteres (curta)", 12, null, { oculta: true }], vaga(),
  ["NCM", 14, (p) => p.ncm, { cor: VERMELHO, grupo: ["Informações Fiscais", 5] }], ["CEST", 13, (p) => p.cest, { cor: VERMELHO }], ["% IPI", 8, (p) => p.ipi, { cor: VERMELHO, formato: "0.00%" }], ["Origem", 13, () => "0 - Nacional", { cor: VERMELHO }], ["UF Origem Fatura", 9, () => "SP", { cor: VERMELHO }],
  ...ESTADOS.flatMap((uf, k) => [["Cód. Sit. Trib.", 8, () => 0, { cor: VERMELHO, grupo: [`Destino do material: ${uf}`, 5] }], ["% ICMS Interno", 9, () => [0.18, 0.2, 0.18, 0.205][k], { cor: VERMELHO, formato: "0.00%" }], ["% Red. B. Calc. ICMS", 10, () => 0, { cor: VERMELHO, formato: "0.00%" }], ["% Subst. Trib. (MVA)", 10, null, { cor: VERMELHO }], ["Embasamento Legal (Protocolo/Decreto)", 20, null, { cor: VERMELHO }]]),
  ["Observações", 26, null, { cor: VERMELHO, opcional: true }], vaga(),
  ...ESTADOS.flatMap((uf, k) => {
    const c = 86 + k * 12, preco = (p) => arredondar(Math.round(p.preco * [0.5, 0.52, 0.51, 0.54][k] * 100) / 100), descontos = Array.from({ length: 10 }, (_, j) => letra(c + 1 + j));
    return [[`Valor Bruto da Tabela ${uf}`, 12, preco, { cor: CINZA, formato: "#,##0.00", grupo: [`Informações Comerciais: ${uf}`, 12] }], ...["% Desc 1", "% Desc 2", "% Desc 3", "% Desc 4", "% Desc 5", "% Desc 6", "Desc % Pub", "Desc % Pag", "% Desc B", "% Desc NF"].map((t, j) => [t, 7.5, j === 0 ? () => 0.05 : null, { cor: CINZA, formato: "0.00%" }]),
      [`Custo Final de Pedido (${uf})`, 13, (p, l) => conta(`${letra(c)}${l}*${descontos.map((d) => `(1-${d}${l})`).join("*")}`, arredondar(preco(p) * 0.95)), { cor: CINZA, formato: "#,##0.00" }]];
  }),
  vaga(), ["Tipo de Frete", 9, () => "CIF", { cor: CINZA }], vaga(), ["Preço de Venda Sugerido", 12, (p) => p.preco, { cor: CINZA, formato: "#,##0.00" }], ["Margem % Gerencial Sugerida", 12, null, { cor: CINZA }],
];
function volume(p) { return arredondar(p.medidas[0] * p.medidas[1] * p.medidas[2]); }

const B = `'${GUIAS.basicos}'!`, linhaB = (l) => l - LINHA_ECOMMERCE + LINHA_BASICOS, vem = (coluna, valor) => (p, l, i) => conta(`${B}${coluna}${linhaB(l)}`, valor(p, i));
// Um título para cada característica técnica, todas ocultas: a ficha serve para qualquer tipo de produto e cada um usa poucas.
const TECNICAS = "Prática Sustentável|Ambiente Indicado|Características do Local de Uso|Tipo de Borda|Absorção de Água|Classe de Risco|Coeficiente de Atrito|Impressão Digital / Estampa|Textura|Tipo de Brilho|Variação de Tonalidade|Metros Quadrados por Embalagem|Antideslizante|Hipoalergênico|Necessita de Instalação Especializada|Película Protetora|Conforto Acústico|Conforto Térmico|Nível de Conforto Acústico|Nível de Conforto Térmico|Procedimento para Aplicação|Resistente a Cupim|Argamassa Indicada|Acabamento da Superfície|Diluição|Volume|Tempo de Secagem|Rendimento por Demão|Número de Demãos|Aplicação|Nível de Odor|Resistência à Abrasão|Possui Pés|Possui Gavetas|Possui Nichos / Prateleiras|Capacidade Máxima de Peso|Tipo de Tecido|Revestimento|Impermeabilidade|Material dos Puxadores|Acompanha Kit de Instalação|Informações sobre a Instalação|Tipo de Suporte de TV|TV Compatível|Produto Ideal para|Tipo da Argamassa|Capacidade do Tambor|Capacidade de Mistura|Motor da Betoneira|Alimentação|Quantidade de Tijolos por m2|Nível de Privacidade do Bloco de Vidro|Quantidade de Telhas por m2|Inclinação|Rotação do Tambor|Amperagem|Frequência|Potência|Voltagem|Metragem por Embalagem|Conexões de Entrada e Saída|Conservação|Local de Instalação do Cabo|Outras Características Técnicas|Temperatura de Operação Ideal|Tipo de Instalação|Diâmetro|Tensão Elétrica|Tipo de Soquete|Acompanha Soquete|Tipo de Lâmpada|Formato da Lâmpada|Potência da Lâmpada|Quantidade de Lâmpadas|Quantidade de Lâmpadas Necessárias|Cor da Luz|Acompanha Lâmpadas|Durabilidade da Lâmpada|Substitui uma Lâmpada Incandescente de|Substitui uma Lâmpada Fluorescente de|Luminosidade|Quanto Ilumina|Local de Montagem|Material do Soquete|Articulável|Comprimento do Cabo|Componentes do Kit|Dimensões dos Componentes do Kit|Acompanha Itens de Instalação|Formato da Bacia|Saída de Esgoto|Acompanha Assento|Assento com Fechamento Suave|Acompanha Torneira|Tipo de Instalação da Cuba|Suporta Triturador de Alimentos|Indicação de Válvula|Diâmetro da Válvula|Volume da Cuba|Possui Conforto PNE|Componentes do Kit Hidráulico|Mínimo MCA|Pressão|Profundidade / Medida EPEFI|Quantidade de Fixadores|Tipo de Fixação|Sistema de Fixação na Parede|Indicado para Cuba|Tipo de Torneira|Torneira Indicada para|Áreas Indicadas|Bitolas Compatíveis|BPA Free|Tipo de Porta|Número de Folhas|Possui Vidro|Possui Grade|Resistência à Umidade|Possui Friso|Lado de Abertura|Antirruído|Impermeabilidade da Porta|Grade Fixa|Possui Entalhes|Tipo de Guarnição|Tipo de Prego / Parafuso|Dimensão do Prego (JP x LPP)|Material do Prego|Travas de Segurança|Tipos de Trincos|Tipo de Fechadura|Acionamento da Lixeira|Acompanha Almofada|Capacidade Máxima de Peso do Móvel|Possui Pedal|Acompanha Gaveta|Acompanha Prateleiras|Acompanha Puxador na Gaveta|Acompanha Puxador na Tampa|Acompanha Rodas|Acompanha Tampa|Capacidade de Peso da Prateleira|Conservação e Manutenção do Produto|Cor da Tampa|Faixa Etária|Material da Gaveta|Material da Prateleira|Material da Tampa|Material das Rodas|Possui Centro Giratório|Produto para Banheiro|Produto para Quarto Adulto|Quantidade de Gavetas|Quantidade de Prateleiras|Quantidade de Rodas|Tipo de Material da Gaveta|Tipo de Material da Prateleira|Tipo de Material da Tampa|Tonalidade da Tampa|Tonalidade das Rodas|Amperagem da Bateria|Baterias Indicadas|Potência da Bateria|Tensão da Bateria|Quantidade de Baterias Indicadas|BPA Free (Ferramenta)|Capacidade de Perfuração da Madeira|Capacidade de Perfuração do Metal|Capacidade Máxima de Perfuração|Tipo da Bateria|Diâmetro do Encaixe|Ferramenta de Uso e Operação|Ferramenta Intercambiável|Produto Tóxico|Rotação Máxima|Rotação Mínima|Modelo da Unidade Interna|Modelo da Unidade Externa|Nível de Ruído|Controle Remoto|Modo Sleep|Capacidade de Refrigeração (BTUs)|Timer|Voltagem do Aparelho|Potência Motorizada em HPs|Motor Cilindrado|Capacidade do Tanque|Rotação Máxima do Motor|Quantidade de Alturas de Corte|Ideal para Áreas até X Metros|Nível de Sombreamento|Tipo de Drenagem|Índice de Resistência à Corrosão|Irrigação|Consumo Anual|Floração".split("|");
const ECOMMERCE = [
  vaga(), ["IT", 4.5, vem("A", (p, i) => String(i + 1).padStart(2, "0"))], ["Material", 11, vem("B", (p, i) => 700101 + i)], ["Descrição no Sistema", 46, vem("L", (p) => p.curta)], ["EAN", 17, vem("C", (p, i) => ean(i))], ["Link da Imagem do Produto", 26, null, { opcional: true }], ["Departamento", 22, vem("AS", (p) => p.mercado[0])],
  ["Categoria", 28, (p) => p.categoria], ["Descrição do Produto no Site", 66, (p) => p.site], ["Palavra-chave", 16, (p) => p.chave],
  ["Altura CM (com embalagem)", 13, (p) => p.medidas[0], { grupo: ["DIMENSÕES COM EMBALAGEM, PARA CALCULAR O FRETE", 4] }], ["Comprimento CM (com embalagem)", 15, (p) => p.medidas[1]], ["Largura CM (com embalagem)", 13, (p) => p.medidas[2]], ["Peso Bruto G (com embalagem)", 14, (p, l) => conta(`${B}AB${linhaB(l)}*1000`, arredondar(p.peso[1] * 1000))],
  ["Altura CM (sem embalagem)", 13, vem("AL", (p) => p.medidas[0]), { grupo: ["DIMENSÕES REAIS DO PRODUTO", 4] }], ["Comprimento CM (sem embalagem)", 15, vem("AM", (p) => p.medidas[1])], ["Largura CM (sem embalagem)", 13, vem("AN", (p) => p.medidas[2])], ["Peso Líquido G (sem embalagem)", 14, (p, l) => conta(`${B}Z${linhaB(l)}*1000`, arredondar(p.peso[0] * 1000))],
  ["Modal", 13, vem("AX", (p) => p.modal)], ["EAN", 17, null, { oculta: true }], ["Código do Fabricante", 13, vem("D", (p, i) => `FX-${1040 + i * 3}`)], ["Mínimo de Venda (peça)", 10, vem("T", () => 1)], ["Unidade de Medida", 10, vem("P", (p) => p.un)],
  ["Material do Produto", 20, (p) => p.material], ["Cor Predominante", 13, (p) => p.cor], ["Acabamento", 13, (p) => p.acabamento], ["Embalagem", 13, null, { oculta: true }], ["Características Técnicas", 62, (p) => p.detalhe], ["Garantia", 11, (p, l) => conta(`${B}BB${linhaB(l)}&" meses"`, `${p.garantia} meses`)], ["Produtos", 13, null, { oculta: true }], ["Tonalidade", 13, (p) => p.cor],
  ["Descrição Detalhada / Benefício", 62, (p) => `${p.detalhe} Acompanha: ${p.contem.toLowerCase()}.`], ...["Altura MKT", "Comprimento MKT", "Largura MKT", "Peso MKT"].map((t) => [t, 11, null, { oculta: true }]), ["Marca", 16, vem("N", (p) => p.marca)], ["Modelo", 16, (p, l, i) => `FX-${1040 + i * 3}`], ["Coleção", 14, null, { opcional: true }], ["Linha do Produto", 14, vem("O", (p) => p.linha)],
  ["Composição", 20, (p) => p.material], ["Conteúdo da Embalagem", 42, (p) => p.contem], ["Advertência", 40, (p) => p.cuidado], ["Entidade Licenciadora / INMETRO", 18, (p) => (/^8[45]/.test(p.ncm) ? "INMETRO" : "Não aplica")], ["Espessura", 12, null, { opcional: true }], ["Norma Técnica", 14, null, { opcional: true }], ["Produto Acompanha Embalagem", 14, () => "Sim"], ["Quantas Peças por Embalagem", 14, (p) => (p.un === "M2" ? 4 : 1)], ["Tipo de Embalagem", 18, (p) => (p.un === "LT" ? "Lata" : "Caixa de papelão")],
  ...TECNICAS.map((t) => [t, 16, null, { oculta: true, opcional: true }]),
  vaga(), vaga(), ["Cadastro", 22, (p, l) => conta(`'${GUIAS.empresa}'!C8`, EMPRESA[0][1]), { cor: GRAFITE, grupo: ["Apresentação ao Comitê de Novos Produtos", 9] }], ["Motivo do Cadastro", 18, () => "Produto novo", { cor: GRAFITE }], ["Chefe de Mercado", 24, vem("AS", (p) => p.mercado[0]), { cor: GRAFITE }], ["Divisão", 18, vem("AT", (p) => p.mercado[1]), { cor: GRAFITE }], ["Família", 18, vem("AU", (p) => p.mercado[2]), { cor: GRAFITE }], ["Segmento", 16, vem("AV", (p) => p.mercado[3]), { cor: GRAFITE }],
  ["Estrutura no Sistema", 13, vem("AW", (p, i) => 90100100 + i * 101), { cor: GRAFITE }], ["Preço de Custo (R$)", 12, vem("CS", (p) => arredondar(Math.round(p.preco * 50) / 100 * 0.95)), { cor: GRAFITE, formato: "#,##0.00" }], ["Preço de Venda (R$)", 12, vem("EG", (p) => p.preco), { cor: GRAFITE, formato: "#,##0.00" }],
  ["Margem % Contrato", 12, null, { cor: GRAFITE, opcional: true }], ["Projeção de Venda / mês (qtd)", 14, null, { cor: GRAFITE, opcional: true }], ["Projeção de Venda / mês (R$)", 14, null, { cor: GRAFITE, oculta: true }], vaga(), vaga(), ["Precisará desenvolver um novo padrão de exposição?", 20, () => "NÃO", { cor: GRAFITE, grupo: ["Informações de Merchandising", 3] }], ["Especificar o acessório de exposição que será utilizado", 24, null, { cor: GRAFITE, opcional: true }], ["Existe ou existirá espaço livre para exposição?", 20, () => "SIM", { cor: GRAFITE }], ["Observações", 26, null, { oculta: true }],
];

const titulo = (cor) => ({ negrito: true, cor: "FFFFFF", tamanho: 9, fundo: cor, borda: BORDA, h: "center", quebra: true });
/** Uma guia de produtos: título no alto, grupos, cabeçalho e os produtos a partir de "inicio". */
function guiaDeProdutos(nome, colunas, inicio, tituloDaGuia) {
  const linhas = Array.from({ length: inicio - 1 }, () => []), mesclas = [], cabeca = inicio - 1, botaoDoMenu = nome === GUIAS.basicos ? 1 : 2;
  linhas[0][botaoDoMenu] = { v: "< MENU", e: { negrito: true, cor: "FFFFFF", tamanho: 9, fundo: AZUL, h: "center" } };
  linhas[0][4] = { v: tituloDaGuia, e: { negrito: true, tamanho: 14, cor: GRAFITE } };
  colunas.forEach(([t, , , o = {}], j) => {
    const cor = o.cor === undefined ? AZUL : o.cor;
    if (cor) linhas[cabeca - 1][j] = { v: t, e: titulo(cor) };
    if (o.junta) mesclas.push(`${letra(j + 1)}${cabeca}:${letra(j + o.junta)}${cabeca}`);
    if (o.grupo) { linhas[cabeca - 2][j] = { v: o.grupo[0], e: { negrito: true, tamanho: 10, cor: GRAFITE } }; mesclas.push(`${letra(j + 1)}${cabeca - 1}:${letra(j + o.grupo[1])}${cabeca - 1}`); }
  });
  for (let i = 0; i < PRODUTOS.length + LINHAS_EM_BRANCO; i++) {
    const p = PRODUTOS[i], l = inicio + i, linha = [];
    colunas.forEach(([, , valor, o = {}], j) => {
      if (o.cor === null) return;
      const v = p && valor ? valor(p, l, i) : "", formula = v && typeof v === "object";
      linha[j] = { ...(formula ? v : { v }), e: { tamanho: 10, cor: GRAFITE, borda: BORDA, ...(o.oculta || formula ? {} : { fundo: o.opcional || !valor ? OPCIONAL : OBRIGATORIO }), ...(o.formato && { formato: o.formato }) } };
    });
    linhas.push(linha);
  }
  return { nome, linhas, larguras: colunas.map((c) => c[1]), alturas: { 1: 30, ...Object.fromEntries(Array.from({ length: cabeca - 3 }, (_, i) => [i + 2, 5])), [cabeca]: 42 }, ocultas: colunas.flatMap((c, j) => (c[3]?.oculta ? [j + 1] : [])), mesclas, semGrade: true, congelar: `${nome === GUIAS.basicos ? "B" : "C"}${inicio}`, links: [[`${letra(botaoDoMenu + 1)}1`, GUIAS.menu]] };
}

function guiaDoMenu() {
  const botao = (v, fundo, cor = "FFFFFF") => ({ v, e: { negrito: true, tamanho: 12, cor, fundo, borda: BORDA, h: "center" } }), nota = (v) => ({ v, e: { tamanho: 9, cor: "55637F", h: "center" } }), texto = (v, negrito) => ({ v, e: { tamanho: 10, cor: GRAFITE, negrito } });
  const linhas = [[], [null, { v: "FICHA DE CADASTRO DE PRODUTOS", e: { negrito: true, tamanho: 18, cor: AZUL } }], [], [null, null, null, null, texto("ORIENTAÇÕES DE PREENCHIMENTO", true)],
    [null, botao("INFORMAÇÕES DA EMPRESA", GRAFITE), null, { v: "", e: { fundo: OBRIGATORIO, borda: BORDA } }, texto("Preenchimento obrigatório")], [null, nota("Preenchimento obrigatório"), null, { v: "", e: { fundo: OPCIONAL, borda: BORDA } }, texto("Preenchimento opcional")], [null, null, null, { v: "", e: { fundo: "FFFFFF", borda: BORDA } }, texto("Não preencher, é automático")],
    [null, botao("DADOS BÁSICOS, FISCAIS E COMERCIAIS", VERMELHO)], [null, nota("Preenchimento obrigatório"), null, null, texto("Em caso de dúvida, entre em contato:", true)], [null, null, null, null, texto("Nome: Rafael Exemplo")],
    [null, botao("DADOS E-COMMERCE", "FFD21F", GRAFITE), null, null, texto("E-mail: cadastro@example.com")], [null, nota("Preenchimento obrigatório"), null, null, texto("Telefone: (00) 5555-0100")]];
  return { nome: GUIAS.menu, linhas, larguras: [4, 48, 6, 9, 44], alturas: { 2: 34, 5: 30, 8: 30, 11: 30 }, semGrade: true, links: [["B5", GUIAS.empresa], ["B8", GUIAS.basicos], ["B11", GUIAS.ecommerce]] };
}

function guiaDaEmpresa() {
  const linhas = [[{ v: "< MENU", e: { negrito: true, cor: "FFFFFF", tamanho: 9, fundo: AZUL, h: "center" } }], [], [], [], [null, null, { v: "Cadastro COMPLETO", e: { negrito: true, cor: "FFFFFF", fundo: "17713F", h: "center" } }], [], []];
  for (const l of EMPRESA) linhas.push(l ? [null, { v: l[0], e: { negrito: true, tamanho: 10, cor: GRAFITE, h: "right" } }, { v: l[1], e: { tamanho: 10, cor: GRAFITE, fundo: OBRIGATORIO, borda: BORDA } }] : []);
  return { nome: GUIAS.empresa, linhas, larguras: [10, 26, 44], alturas: { 1: 30, 5: 28 }, semGrade: true, links: [["A1", GUIAS.menu]] };
}

export const fichaDeExemplo = () => criarXlsx([guiaDoMenu(), guiaDaEmpresa(), guiaDeProdutos(GUIAS.basicos, BASICOS, LINHA_BASICOS, "FICHA DE CADASTRO: PRODUTOS PARA REVENDA"), guiaDeProdutos(GUIAS.ecommerce, ECOMMERCE, LINHA_ECOMMERCE, "DADOS PARA O E-COMMERCE")]);
