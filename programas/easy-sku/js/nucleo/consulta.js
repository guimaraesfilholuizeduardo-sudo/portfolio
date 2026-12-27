// Busca em linhas [código, nome, ...]: começo do nome, começo de palavra, meio do nome e, por fim, outras colunas.
import { strip, splitEspacos } from "./py.js";

export function buscarRegistros(registros, termo) {
  termo = strip(termo).toLowerCase();
  if (!termo) return [];
  const grupos = [[], [], [], []];
  for (const linha of registros) {
    const nome = linha.length > 1 ? strip(linha[1]).toLowerCase() : "";
    if (nome.startsWith(termo)) grupos[0].push(linha);
    else if (splitEspacos(nome).some((p) => p.startsWith(termo))) grupos[1].push(linha);
    else if ([...termo].length > 2) {
      if (nome.includes(termo)) grupos[2].push(linha);
      else if (linha.join(" ").toLowerCase().includes(termo)) grupos[3].push(linha);
    }
  }
  return grupos.flat();
}
