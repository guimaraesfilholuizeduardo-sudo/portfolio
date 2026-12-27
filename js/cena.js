// Cena de abertura: 7.000 peças, uma por SKU, saem da bagunça, são pintadas de amarelo e viram um gráfico de 10 semanas por 7 dias.
// WebGL 2 puro, sem biblioteca, com sombra projetada.
// Tudo o que se move é calculado na placa de vídeo; aqui só passam o tempo, a câmera e o ponteiro.
const COLUNAS = 100, LINHAS = 70, TOTAL = COLUNAS * LINHAS, FIM = 5.6;
// Altura de cada bloco: uma linha por dia (de segunda a domingo), uma coluna por semana. É desenho, não é dado.
const ALTURAS = [[5, 7, 6, 9, 8, 11, 9, 13, 12, 15], [7, 8, 10, 9, 12, 10, 14, 12, 16, 14], [6, 9, 8, 12, 10, 13, 12, 17, 14, 19], [8, 7, 11, 10, 13, 12, 15, 13, 18, 16], [5, 8, 7, 9, 11, 9, 13, 11, 14, 17], [2, 3, 2, 4, 3, 5, 4, 5, 6, 5], [1, 1.5, 1, 2, 1.5, 2, 1, 2.5, 2, 3]];

const COMUM = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec2 aLugar; layout(location=3) in vec4 aSorte; layout(location=4) in float aAltura;
uniform float uT; uniform float uOnda; uniform vec4 uPonteiro;
mat3 giro(vec3 e, float a) { float c = cos(a), s = sin(a), k = 1. - c;
  return mat3(c + e.x*e.x*k, e.y*e.x*k + e.z*s, e.z*e.x*k - e.y*s, e.x*e.y*k - e.z*s, c + e.y*e.y*k, e.z*e.y*k + e.x*s, e.x*e.z*k + e.y*s, e.y*e.z*k - e.x*s, c + e.z*e.z*k); }
void peca(out vec3 mundo, out vec3 normal, out float pintada) {
  float longe = (aLugar.x + 50.) * .011 + (35. - aLugar.y) * .008, espera = longe + aSorte.x * .5;
  float k = clamp((uT - espera) / 1.5, 0., 1.), v = pow(1. - k, 3.);
  pintada = smoothstep(0., .28, uT - espera - 1.42);
  float pulo = sin(3.14159 * clamp((uT - espera - 1.35) / .5, 0., 1.)) * .9;
  vec3 solto = vec3(aLugar.x * 1.25 + (aSorte.y - .5) * 46., 5. + aSorte.z * 34., aLugar.y * 1.2 + (aSorte.w - .5) * 40.);
  float c = clamp((uT - longe * .75 - 3.3) / 1.4, 0., 1.), cresce = 1. - pow(1. - c, 4.);
  vec3 lugar = vec3(aLugar.x, pulo + aAltura * cresce * (1. + uOnda * .07 * sin(uT * .9 + aAltura * 1.7)), aLugar.y);
  vec2 d = aLugar - uPonteiro.xy; float perto = exp(-dot(d, d) / 26.) * uPonteiro.z;
  lugar.y += perto * (3.2 + aSorte.x * 1.8);
  mat3 g = giro(normalize(aSorte.yzw - .5 + .001), v * (4. + aSorte.x * 6.));
  g = giro(normalize(vec3(d.y, 0., -d.x) + .0001), perto * .55) * g;
  vec3 corpo = aPos; corpo.xz *= 1. + .07 * (1. - v);
  if (aPos.y < 0.) corpo.y -= aAltura * cresce * (1. - v);   // a peça desce até o chão e o bloco fica maciço
  mundo = mix(lugar, solto, v) + g * corpo; normal = g * aNormal;
}`;
const VISTA_V = COMUM + `
uniform mat4 uVP, uLuz; out vec3 vN; out vec3 vS; out vec3 vCor; out vec3 vM;
void main() { vec3 m, n; float p; peca(m, n, p);
  vec3 topo = mix(vec3(.93, .95, .985), vec3(1., .60, .008) * (.95 + aSorte.y * .1), p), lado = mix(vec3(.72, .78, .88), vec3(.15, .30, .90), p);
  vCor = aNormal.y > .3 ? topo : lado; vN = n; vM = m; vec4 s = uLuz * vec4(m + n * .06, 1.); vS = s.xyz * .5 + .5; gl_Position = uVP * vec4(m, 1.); }`;
const SOMBRA_GLSL = `uniform highp sampler2DShadow uSombra;
float luz(vec3 s) { if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) return 1.; float r = 0.; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) r += texture(uSombra, vec3(s.xy + vec2(i, j) / 1700., s.z - .0012)); return r / 9.; }`;
const VISTA_F = `#version 300 es
precision highp float; in vec3 vN; in vec3 vS; in vec3 vCor; in vec3 vM; uniform vec3 uSol, uOlho; ${SOMBRA_GLSL} out vec4 cor;
void main() { vec3 n = normalize(vN); float s = luz(vS), l = max(dot(n, uSol), 0.) * s; vec3 olho = normalize(uOlho - vM);
  vec3 c = vCor * (vec3(.36, .42, .54) * (.62 + .38 * n.y) + vec3(1.02, .96, .86) * l) + pow(max(dot(n, normalize(uSol + olho)), 0.), 60.) * .16 * s;
  cor = vec4(pow(min(c, 1.), vec3(1. / 2.2)), 1.); }`;
const SOMBRA_V = COMUM + `uniform mat4 uLuz; void main() { vec3 m, n; float p; peca(m, n, p); gl_Position = uLuz * vec4(m, 1.); }`;
const SOMBRA_F = `#version 300 es
precision mediump float; void main() {}`;
const CHAO_V = `#version 300 es
layout(location=0) in vec3 aPos; uniform mat4 uVP, uLuz; out vec3 vS; void main() { vec3 m = vec3(aPos.x * 260., -.42, aPos.z * 260.); vS = (uLuz * vec4(m, 1.)).xyz * .5 + .5; gl_Position = uVP * vec4(m, 1.); }`;
const CHAO_F = `#version 300 es
precision highp float; in vec3 vS; ${SOMBRA_GLSL} out vec4 cor; void main() { float a = (1. - luz(vS)) * .26; cor = vec4(vec3(.07, .13, .3) * a, a); }`;

const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unir = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
function mult(a, b) { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) r[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k]; return r; }
function olhar(olho, alvo) { const z = unir(sub(olho, alvo)), x = unir(cruz([0, 1, 0], z)), y = cruz(z, x); return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, olho), -dot(y, olho), -dot(z, olho), 1]), x, y, z }; }

/** Peça com a quina de cima chanfrada: posição e normal de cada vértice. */
function peca() {
  const L = 0.455, B = 0.075, T = 0.3, F = -0.4, v = [];
  const quad = (a, b, c, d) => { const n = unir(cruz(sub(b, a), sub(c, a))); for (const p of [a, b, c, a, c, d]) v.push(...p, ...n); };
  const canto = (r, y) => [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]], topo = canto(L - B, T), quina = canto(L, T - B), base = canto(L, F);
  quad(...topo);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(quina[i], quina[j], topo[j], topo[i]); quad(base[i], base[j], quina[j], quina[i]); }
  return new Float32Array(v);
}

/** Quando o aparelho não acompanha, a qualidade cai um degrau por vez: pontos por pixel e tamanho da sombra. Depois do último, a cena para no desenho final. */
const QUALIDADE = [{ pontos: 1, sombra: 2048 }, { pontos: 0.7, sombra: 1024 }, { pontos: 0.45, sombra: 512 }], LENTO = 45, AMOSTRA = 10;

/** Liga a cena no canvas. "abaixoDe": em tela estreita as peças ficam abaixo deste elemento. Devolve false quando o navegador não tem WebGL 2; a página então mostra o desenho parado. */
export function ligarCena(tela, { parada = false } = {}) {
  const gl = tela.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
  if (!gl) return false;
  const programa = (vs, fs) => {
    const p = gl.createProgram();
    for (const [tipo, fonte] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(tipo); gl.shaderSource(s, fonte); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); }
    gl.linkProgram(p);
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  const vista = programa(VISTA_V, VISTA_F), sombra = programa(SOMBRA_V, SOMBRA_F), chao = programa(CHAO_V, CHAO_F);

  const malha = peca(), lugares = new Float32Array(TOTAL * 7);
  let semente = 7; const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const RUA = 1.1, noLugar = (i, n) => i - (n - 1) / 2 + (Math.floor(i / 10) - (n / 10 - 1) / 2) * RUA;   // blocos de 10 por 10, com um vão entre eles
  for (let i = 0; i < TOTAL; i++) { const c = i % COLUNAS, l = Math.floor(i / COLUNAS); lugares.set([noLugar(c, COLUNAS), noLugar(l, LINHAS), sorte(), sorte(), sorte(), sorte(), ALTURAS[Math.floor(l / 10)][Math.floor(c / 10)]], i * 7); }
  const guardar = (dados) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW); };
  const pecas = gl.createVertexArray(); gl.bindVertexArray(pecas);
  guardar(malha); for (const [i, de] of [[0, 0], [1, 12]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, de); }
  guardar(lugares); for (const [i, n, de] of [[2, 2, 0], [3, 4, 8], [4, 1, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, de); gl.vertexAttribDivisor(i, 1); }
  const piso = gl.createVertexArray(); gl.bindVertexArray(piso);
  guardar(new Float32Array([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, -1, 0, -1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const quadro = gl.createFramebuffer(); let mapa = null, LADO = 0, nivel = 0;
  function fazerSombra(lado) {
  if (mapa) gl.deleteTexture(mapa);
  LADO = lado; mapa = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, mapa); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, LADO, LADO);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, quadro); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, mapa, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  }
  fazerSombra(QUALIDADE[0].sombra);

  const sol = unir([-0.55, 0.78, 0.42]), alcance = 78, fundoLuz = 260, uLuz = mult(new Float32Array([1 / alcance, 0, 0, 0, 0, 1 / alcance, 0, 0, 0, 0, -2 / fundoLuz, 0, 0, 0, -1, 1]), olhar(sol.map((v) => v * 130), [0, 0, 0]).m);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // ---------------- câmera, ponteiro e relógio ----------------
  let pai = null, abaixoDe = null, larga = null, deitada = false, subida = 0, quadros = [], largura = 0, altura = 0, camera = null, rolagem = 0, visivel = true, pedido = 0, comeco = 0, ultimo = 0, tempo = parada ? 60 : 0;
  const ponteiro = { x: 0, z: 0, forca: 0, alvoX: 0, alvoZ: 0, alvoForca: 0 };
  function medir() {
    const r = tela.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, r.width < 800 ? 2 : 1.75) * QUALIDADE[nivel].pontos;
    largura = r.width; altura = r.height; tela.width = Math.max(1, Math.round(largura * dpr)); tela.height = Math.max(1, Math.round(altura * dpr));
    deitada = !!larga?.matches;
    subida = deitada || !abaixoDe || !altura ? 0 : descer(1 - (2 * (abaixoDe.getBoundingClientRect().bottom - r.top + 26)) / altura);
  }
  /** Quanto a cena sobe ou desce para o bloco mais alto ficar na altura "alvo" da tela. */
  function descer(alvo) {
    subida = 0; const guardada = rolagem; rolagem = 0; apontar(); rolagem = guardada;
    let topo = -Infinity; const { vp } = camera;
    for (let i = 0; i < TOTAL; i++) { const x = lugares[i * 7], z = lugares[i * 7 + 1], y = lugares[i * 7 + 6] * 1.07 + 0.5; topo = Math.max(topo, (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / (vp[3] * x + vp[7] * y + vp[11] * z + vp[15])); }
    return alvo - topo;
  }
  function apontar() {
    const a = 0.62 - rolagem * 0.35, e = (deitada ? 0.62 : 0.66) + rolagem * 0.25, dist = 178;
    const olho = [Math.sin(a) * Math.cos(e) * dist, Math.sin(e) * dist, Math.cos(a) * Math.cos(e) * dist], o = olhar(olho, [0, 0, 0]), f = 1 / Math.tan(0.24), asp = largura / altura, dx = deitada ? 0.52 : 0.1, dy = deitada ? -0.12 : subida, perto = 20, longe = 420;
    const proj = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, -dx, -dy, (longe + perto) / (perto - longe), -1, 0, 0, (2 * longe * perto) / (perto - longe), 0]);
    camera = { olho, o, f, asp, dx, dy, vp: mult(proj, o.m) };
  }
  /** Ponto da folha embaixo do ponteiro. */
  function mirar(x, y) {
    const r = tela.getBoundingClientRect(), { o, olho, f, asp, dx, dy } = camera, nx = ((x - r.left) / r.width) * 2 - 1 - dx, ny = 1 - ((y - r.top) / r.height) * 2 - dy;
    const d = [0, 1, 2].map((i) => o.x[i] * (nx * asp / f) + o.y[i] * (ny / f) - o.z[i]), k = (8 - olho[1]) / d[1];
    ponteiro.alvoX = olho[0] + d[0] * k; ponteiro.alvoZ = olho[2] + d[2] * k;
    const dentro = k > 0 && Math.abs(ponteiro.alvoX) < COLUNAS / 2 + 10 && Math.abs(ponteiro.alvoZ) < LINHAS / 2 + 10;
    if (dentro && ponteiro.forca < 0.05) { ponteiro.x = ponteiro.alvoX; ponteiro.z = ponteiro.alvoZ; }
    ponteiro.alvoForca = dentro ? 1 : 0;
  }
  function desenhar() {
    const onda = parada ? 0 : Math.min(1, Math.max(0, (tempo - FIM + 1) / 2.5)), usar = ({ p, u }) => { gl.useProgram(p); gl.uniform1f(u.uT, tempo); gl.uniform1f(u.uOnda, onda); gl.uniform4f(u.uPonteiro, ponteiro.x, ponteiro.z, ponteiro.forca, 0); gl.uniformMatrix4fv(u.uLuz, false, uLuz); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, quadro); gl.viewport(0, 0, LADO, LADO); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(pecas); gl.disable(gl.BLEND);
    usar(sombra); gl.drawArraysInstanced(gl.TRIANGLES, 0, malha.length / 6, TOTAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, tela.width, tela.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    usar(vista); gl.uniformMatrix4fv(vista.u.uVP, false, camera.vp); gl.uniform3fv(vista.u.uSol, sol); gl.uniform3fv(vista.u.uOlho, camera.olho); gl.drawArraysInstanced(gl.TRIANGLES, 0, malha.length / 6, TOTAL);
    gl.useProgram(chao.p); gl.bindVertexArray(piso); gl.enable(gl.BLEND); gl.uniformMatrix4fv(chao.u.uVP, false, camera.vp); gl.uniformMatrix4fv(chao.u.uLuz, false, uLuz); gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  function passo(agora) {
    pedido = 0;
    const passou = ultimo ? agora - ultimo : 0, dt = Math.min(0.12, passou / 1000); ultimo = agora;
    if (!parada && passou) aliviar(passou);
    if (!parada) tempo += dt;
    const puxar = 1 - Math.exp(-dt * 9);
    ponteiro.x += (ponteiro.alvoX - ponteiro.x) * puxar; ponteiro.z += (ponteiro.alvoZ - ponteiro.z) * puxar; ponteiro.forca += (ponteiro.alvoForca - ponteiro.forca) * puxar * 0.7;
    apontar(); desenhar();
    if (!parada) pedir();
  }
  /** Mede o tempo entre os quadros; se o do meio da amostra passa do limite, desce um degrau. */
  function aliviar(ms) {
    if (quadros.push(ms) < AMOSTRA) return;
    const meio = quadros.sort((a, b) => a - b)[AMOSTRA >> 1]; quadros = [];
    tela.dataset.ms = Math.round(meio);
    if (meio < LENTO) return;
    if (nivel < QUALIDADE.length - 1) { nivel++; fazerSombra(QUALIDADE[nivel].sombra); medir(); } else { parada = true; tempo = 60; ponteiro.forca = 0; nivel = 0; fazerSombra(QUALIDADE[0].sombra); medir(); }
    tela.dataset.qualidade = parada ? "parada" : nivel;
  }
  function pedir() { if (!pedido && visivel && !document.hidden) pedido = requestAnimationFrame(passo); }
  const acordar = () => { ultimo = 0; quadros = []; pedir(); };

  medir(); apontar();
  new ResizeObserver(() => { medir(); acordar(); }).observe(tela);
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) acordar(); }).observe(tela);
  document.addEventListener("visibilitychange", acordar);
  addEventListener("scroll", () => { rolagem = Math.min(1, Math.max(0, scrollY / Math.max(1, altura))); if (parada) return; pedir(); }, { passive: true });
  document.fonts?.ready.then(() => { medir(); acordar(); });
  if (!parada && matchMedia("(hover: hover)").matches) addEventListener("pointermove", (e) => { if (pai?.contains(e.target)) mirar(e.clientX, e.clientY); else ponteiro.alvoForca = 0; }, { passive: true });
  tela.addEventListener("webglcontextlost", (e) => { e.preventDefault(); visivel = false; tela.hidden = true; document.documentElement.classList.add("sem-cena"); });
  /** Leva a cena para outro lugar da página. "deitada": quando vale, os blocos ficam à direita do texto; senão, abaixo dele. */
  function mudar(novo, { abaixoDe: texto = null, deitada: quando = null } = {}) {
    if (pai !== novo) { pai = novo; pai.prepend(tela); }
    abaixoDe = texto; larga = quando; ponteiro.forca = ponteiro.alvoForca = 0; rolagem = 0; visivel = true;
    medir(); if (altura) { apontar(); desenhar(); } acordar();
  }
  return { mudar };
}
