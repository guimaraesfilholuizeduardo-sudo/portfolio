// O mesmo servidor de teste do site, abrindo o programa WESTSUP.
import { abrirSite as abrir } from "../../../testes/navegador/comum.mjs";
export const abrirSite = (opcoes) => abrir({ pagina: "programas/westsup/programa.html", ...opcoes });
export { comExemplo } from "../../../testes/navegador/comum.mjs";
