// As ferramentas do Easy SKU, na ordem do menu. Cada tela só é baixada quando é aberta pela primeira vez.
// Telas com o mesmo "menu" ocupam um item só e aparecem como guias no alto da ferramenta. "antes" é o nome antigo, que a busca ainda acha.
// "uso" conta para que a ferramenta servia na equipe; aparece na apresentação e no alto da tela.
const descricao = (tipo) => async () => ({ montar: (await import("./abas/descricoes.js")).montar(tipo) });
const codigo = (tipo) => async () => ({ montar: (await import("./abas/codigos.js")).montar(tipo) });
const DESCRICOES = { grupo: "Corrigir e conferir", icone: "texto", menu: "Descrições", resumo: "Deixa a longa, a curta e a do e-commerce no padrão, com a marca no final.",
  uso: "A descrição chegava do fornecedor fora do nosso padrão, no mínimo 50 por planilha. Sem a ferramenta, era devolver tudo ou arrumar uma por uma na mão." };
const CODIGOS = { grupo: "Corrigir e conferir", icone: "codigo", menu: "NCM e CEST", resumo: "Confere a quantidade de dígitos e coloca os pontos no lugar." };

export const FERRAMENTAS = [
  { id: "descricao-longa", ...DESCRICOES, aba: "Longa", nome: "Descrição longa", frase: "Maiúsculas, sem caracteres proibidos, marca no final e até 70 letras.", carregar: descricao("longa") },
  { id: "descricao-curta", ...DESCRICOES, aba: "Curta", nome: "Descrição curta", frase: "A mesma regra da longa, encurtada para caber em 40 letras.", carregar: descricao("curta") },
  { id: "descricao-ecommerce", ...DESCRICOES, aba: "E-commerce", nome: "Descrição e-commerce", frase: "Iniciais maiúsculas e marca no final, sem limite de letras.", carregar: descricao("ecommerce") },
  { id: "planilha-analyzer", grupo: "Corrigir e conferir", icone: "ficha", nome: "Conferir ficha", antes: "Planilha Analyzer", frase: "Confere a ficha inteira, mostra o antes e o depois e devolve a planilha corrigida.", uso: "A ficha chegava com no mínimo 50 descrições, fora do nosso padrão. Aqui ela é corrigida inteira, de uma vez.", carregar: () => import("./abas/analyzer.js") },
  { id: "ncm", ...CODIGOS, aba: "NCM", nome: "NCM", frase: "Confere os 8 dígitos e coloca os pontos no lugar.", carregar: codigo("NCM") },
  { id: "cest", ...CODIGOS, aba: "CEST", nome: "CEST", frase: "Confere os 7 dígitos e coloca os pontos no lugar.", carregar: codigo("CEST") },
  { id: "consulta-rapida", grupo: "Corrigir e conferir", icone: "etiqueta", nome: "Marcas e categorias", antes: "Consulta rápida", frase: "Acha o código de uma marca ou categoria enquanto você digita.", carregar: () => import("./abas/consulta.js") },
  { id: "cods-livres", grupo: "Acompanhar e organizar", icone: "planilha", nome: "Contar cadastros", antes: "Cods Livres", frase: "Conta os SKUs pintados de amarelo na planilha e acompanha a semana de cada pessoa.", uso: "A gente precisava medir quantos SKUs foram cadastrados e como foi o fluxo da semana. Isso dava visão para os gerentes.", carregar: () => import("./abas/livres.js") },
  { id: "process-localizator", grupo: "Acompanhar e organizar", icone: "pasta", nome: "Achar processo", antes: "Process Localizator", frase: "Procura as planilhas de um processo em uma pasta e nas subpastas.", carregar: () => import("./abas/localizador.js") },
  { id: "relatorios-de-erro", grupo: "Acompanhar e organizar", icone: "alerta", nome: "Relatório de erros", antes: "Relatórios de erro", frase: "Registra problemas de cadastro em Word, com título, texto e print.", carregar: () => import("./abas/relatorios.js") },
  { id: "banco-de-macros", grupo: "Acompanhar e organizar", icone: "macro", nome: "Macros do Excel", antes: "Banco de Macros", frase: "Guarda suas macros para achar e copiar rápido.", carregar: () => import("./abas/macros.js") },
  { id: "configuracoes", grupo: "", icone: "ajustes", nome: "Configurações", frase: "Listas de marcas e categorias, limites, posições da ficha e backup.", carregar: () => import("./abas/config.js") },
];

/** Itens do menu: [{ nome, icone, grupo, frase, telas }] */
export const MENU = [];
for (const f of FERRAMENTAS) {
  const nome = f.menu || f.nome, igual = MENU.find((m) => m.nome === nome);
  if (igual) igual.telas.push(f); else MENU.push({ nome, icone: f.icone, grupo: f.grupo, frase: f.resumo || f.frase, telas: [f] });
}
export const itemDe = (id) => MENU.find((m) => m.telas.some((f) => f.id === id));
