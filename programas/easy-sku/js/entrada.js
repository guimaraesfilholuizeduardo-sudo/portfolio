// Aplica o tema guardado antes de a página aparecer, para não piscar. Sem escolha, vale o claro.
(() => {
  let tema = null;
  try { tema = localStorage.getItem("easysku.visual"); } catch { /* sem armazenamento: fica o claro */ }
  document.documentElement.dataset.tema = tema === "escuro" ? "escuro" : "claro";
})();
