// node testes/paridade/rodar.mjs            roda todos os testes que não precisam de navegador
import { readdirSync } from "node:fs";
let certos = 0;
const erros = [];
function conferir(grupo, obtido, esperado, nota = "") {
  const a = JSON.stringify(obtido), b = JSON.stringify(esperado);
  if (a === b) certos++; else erros.push(`${grupo} ${nota}\n   saiu     ${a}\n   esperado ${b}`);
}
for (const nome of readdirSync(new URL(".", import.meta.url)).filter((n) => n.endsWith(".mjs") && n !== "rodar.mjs").sort()) {
  await (await import(`./${nome}`)).default(conferir);
}
for (const e of erros.slice(0, 15)) console.log("ERRO", e);
console.log(`${certos} conferências certas, ${erros.length} com erro`);
process.exitCode = erros.length ? 1 : 0;
