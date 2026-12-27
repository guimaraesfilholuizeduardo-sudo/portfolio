// Atalho para criar elementos: el("div.classe", { atributos }, filhos...)
export function el(tag, attrs = {}, ...filhos) {
  const [nome, ...classes] = tag.split(".");
  const e = document.createElement(nome || "div");
  if (classes.length) e.className = classes.join(" ");
  if (attrs instanceof Node || typeof attrs === "string" || Array.isArray(attrs)) { filhos.unshift(attrs); attrs = {}; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") Object.assign(e.style, v);
    else if (k in e && typeof v !== "string") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) e.append(f);
  return e;
}

export const botao = (texto, onclick, classe = "") => el("button.btn" + (classe ? "." + classe : ""), { type: "button", onclick }, texto);
export const campo = (rotulo, controle, ajuda) => el("label.campo", {}, el("span", {}, rotulo), controle, ajuda && el("small", {}, ajuda));
export const marcar = (rotulo, ligado, aoMudar) => { const c = el("input", { type: "checkbox", checked: ligado, onchange: () => aoMudar?.(c.checked) }); return Object.assign(el("label.marcar", {}, c, el("span", {}, rotulo)), { caixa: c }); };
export const escolha = (opcoes, atual, aoMudar) => { const s = el("select", { onchange: () => aoMudar?.(s.value) }, opcoes.map(([v, t]) => el("option", { value: v, selected: v === atual }, t))); return s; };
export const plural = (n, um, varios) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
export const tamanhoDe = (n) => (n >= 1048576 ? `${(n / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`);
/** Junta chamadas seguidas em uma só, depois de uma pausa. */
export const comPausa = (f, ms = 150) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
/** Texto de situação de uma ferramenta: { raiz, dizer(texto, "ok" | "erro" | "alerta" | "") }. */
export function situacao() {
  const raiz = el("p.situacao", { role: "status" });
  return { raiz, dizer(texto, tipo = "") { raiz.textContent = texto; raiz.className = `situacao ${tipo}`; } };
}
