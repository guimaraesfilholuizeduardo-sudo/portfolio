// Os móveis do cartão do WESTSUP: a pilha que se mexe e desvia do ponteiro, como na página de apresentação dele.
// Móveis, luz e movimento vieram de lá (js/apresentacao do Westsup-web); aqui fica só a pilha, sem o catálogo.
import { WebGLRenderer, Scene, PerspectiveCamera, DirectionalLight, NeutralToneMapping, PCFShadowMap, Color, Mesh, PlaneGeometry, ShadowMaterial, Vector3, Quaternion, Euler } from "./three.js";
import { criarMateriais, criarMovel } from "./moveis.js";
import { criarAmbiente } from "./luz.js";

const FOV = 24, DIST = 14, Z_PAREDE = -3.4;
const MOVEIS = ["estante", "sofa", "vaso", "cadeira", "luminaria", "poltrona", "cogumelo", "comoda", "pufe", "mesa", "espelho"];
const MIUDEZAS = [["almofada", "veludoLilas", 0.5], ["bola", "lacaManteiga", 0.34], ["argola", "lacaGelo", 0.5], ["livros", null, 0.5], ["banco", "lacaManteiga", 0.62],
  ["tigela", "lacaRosa", 0.42], ["bola", "lacaTomate", 0.3], ["almofada", "veludoTomate", 0.46], ["argola", "lacaTomate", 0.38], ["bola", "lacaGarrafa", 0.26], ["tigela", "lacaGarrafa", 0.4], ["bola", "gesso", 0.36]];

/** Liga os móveis no canvas. "medir" devolve { largura, altura, area: { x, y, w, h } } em pixels.
 * Só resolve depois do primeiro desenho pronto, com a pilha já formada. */
export async function criarCena(canvas, { fundo, medir }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const cena = new Scene(), camera = new PerspectiveCamera(FOV, 1, 1, 60);
  cena.background = new Color(fundo);
  cena.environment = criarAmbiente(renderer); cena.environmentIntensity = 0.82;
  camera.position.z = DIST;

  const sol = new DirectionalLight("#fff8ef", 2.5);
  sol.position.set(-2.6, 4.8, 11); sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024); sol.shadow.radius = 6; sol.shadow.normalBias = 0.03; sol.shadow.bias = -0.0004;
  cena.add(sol, sol.target);
  const parede = new Mesh(new PlaneGeometry(60, 40), new ShadowMaterial({ color: "#3b2f7a", opacity: 0.17 }));
  parede.position.z = Z_PAREDE; parede.receiveShadow = true; cena.add(parede);

  const mats = criarMateriais();
  const itens = [...MOVEIS.map((nome) => [nome, null, 0.98]), ...MIUDEZAS].map(([nome, mat, raio], i) => {
    const a = i * 2.39996, d = 7 + (i % 5), malha = criarMovel(nome, mats, mat || undefined);
    cena.add(malha);
    return { malha, raio, i, pos: new Vector3(Math.cos(a) * d, Math.sin(a) * d * 0.8, ((i * 7) % 5) - 2), vel: new Vector3(),
      rot: new Quaternion().setFromEuler(new Euler(i * 1.7, i * 2.3, i * 0.9)), ang: new Vector3(Math.sin(i * 3.1), Math.cos(i * 1.7), Math.sin(i * 5.3)).multiplyScalar(0.5) };
  });

  // ---------------- medidas: pixels -> mundo ----------------
  let rodando = false, parada = false, antes = 0, lentos = 0, medidos = 0;
  const PONTOS = Math.min(devicePixelRatio || 1, 1.75);
  let L = 0, A = 0, porPx = 1, dpr = PONTOS, escala = 1, largo = 1;   // largo menor que 1: a pilha se espalha para os lados
  const alvo = new Vector3(), noPlano = (px, py) => [(px - L / 2) * porPx, (A / 2 - py) * porPx];
  function redimensionar() {
    const m = medir(), { x, y, w, h } = m.area;
    if (!m.largura || !m.altura) return;
    L = m.largura; A = m.altura;
    porPx = (2 * DIST * Math.tan((FOV * Math.PI) / 360)) / A;
    camera.aspect = L / A; camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr); renderer.setSize(L, A, false);
    const lado = (Math.max(L, A) / 2) * porPx * 1.5;
    Object.assign(sol.shadow.camera, { left: -lado, right: lado, top: lado, bottom: -lado, near: 1, far: 30 });
    sol.shadow.camera.updateProjectionMatrix();
    alvo.set(...noPlano(x + w / 2, y + h / 2), 0);
    escala = (Math.min(h * 1.45, w * 0.8) * porPx) / 5.1;
    largo = Math.min(1, Math.max(0.1, (h / w) * 0.42));
    if (parada) renderer.render(cena, camera);
  }

  // ---------------- movimento da pilha ----------------
  const mouse = { x: 0, y: 0, vx: 0, vy: 0, dentro: false, forca: 0 }, tmp = new Vector3(), tmp2 = new Vector3(), q = new Quaternion();
  let tempo = 0;
  function passo(dt) {
    for (const it of itens) {
      tmp.copy(alvo).sub(it.pos);
      const puxa = dt * (10 + 5 / (1 + tmp.length()));
      it.vel.x += tmp.x * puxa * largo; it.vel.y += tmp.y * puxa; it.vel.z += tmp.z * puxa * 1.3;
      // redemoinho lento: a pilha nunca para
      it.vel.x += (-(it.pos.y - alvo.y) * 0.9 + Math.sin(tempo * 0.7 + it.i) * 0.5) * dt;
      it.vel.y += ((it.pos.x - alvo.x) * 0.55 + Math.cos(tempo * 0.6 + it.i * 2) * 0.5) * dt;
      it.vel.z += Math.sin(tempo * 0.5 + it.i * 1.3) * 0.7 * dt - it.pos.z * dt * 2.5;
      if (mouse.forca > 0.01) {   // empurrão fraco: o cartão é pequeno, e a pilha não pode sair dele
        const dx = it.pos.x - mouse.x, dy = it.pos.y - mouse.y, alcance = (it.raio + 1.15) * escala, dm = Math.hypot(dx, dy, it.pos.z * 0.4);
        if (dm < alcance) {
          const f = (1 - dm / alcance) * mouse.forca;
          it.vel.x += (dx / (dm + 0.05)) * f * 34 * dt + mouse.vx * f * 0.4; it.vel.y += (dy / (dm + 0.05)) * f * 34 * dt + mouse.vy * f * 0.4;
          it.ang.x += -mouse.vy * f * 2.2; it.ang.y += mouse.vx * f * 2.2;
        }
      }
      it.vel.multiplyScalar(Math.exp(-2.6 * dt));
      const v = it.vel.length(); if (v > 14) it.vel.multiplyScalar(14 / v);
      it.pos.addScaledVector(it.vel, dt);
      it.ang.multiplyScalar(Math.exp(-0.9 * dt));
      const w = it.ang.length(); if (w > 5) it.ang.multiplyScalar(5 / w);
      if (w < 0.32) { it.ang.x += Math.sin(it.i * 3.1) * dt * 0.4; it.ang.y += Math.cos(it.i * 1.7) * dt * 0.4; }
      if (w > 1e-4) { q.setFromAxisAngle(tmp.copy(it.ang).divideScalar(w), w * dt); it.rot.premultiply(q).normalize(); }
    }
    for (let a = 0; a < itens.length; a++) for (let b = a + 1; b < itens.length; b++) {
      const A1 = itens[a], B = itens[b], soma = (A1.raio + B.raio) * escala * 0.8;
      tmp.copy(B.pos).sub(A1.pos);
      const d = tmp.length() || 1e-3;
      if (d >= soma) continue;
      tmp.divideScalar(d);
      const ma = A1.raio ** 3, mb = B.raio ** 3, sobra = (soma - d) * 0.32;
      A1.pos.addScaledVector(tmp, (-sobra * mb) / (ma + mb)); B.pos.addScaledVector(tmp, (sobra * ma) / (ma + mb));
      const rel = tmp2.copy(B.vel).sub(A1.vel).dot(tmp);
      if (rel < 0) {
        A1.vel.addScaledVector(tmp, (rel * 1.15 * mb) / (ma + mb)); B.vel.addScaledVector(tmp, (-rel * 1.15 * ma) / (ma + mb));
        A1.ang.y += rel * 0.04; B.ang.x -= rel * 0.04;
      }
    }
  }
  function avancar(dt) {
    tempo += dt;
    mouse.forca += ((mouse.dentro ? 1 : 0) - mouse.forca) * (1 - Math.exp(-6 * dt));
    for (let resto = Math.min(dt, 0.05); resto > 1e-4; resto -= 1 / 90) passo(Math.min(resto, 1 / 90));
    mouse.vx *= Math.exp(-10 * dt); mouse.vy *= Math.exp(-10 * dt);
    for (const { malha, pos, rot, raio } of itens) { malha.position.copy(pos); malha.quaternion.copy(rot); malha.scale.setScalar(raio * escala); }
  }

  function laco(agora) {
    const dt = Math.min(0.1, (agora - antes) / 1000 || 0.016); antes = agora;
    avancar(dt); renderer.render(cena, camera);
    // aparelho lento: baixa a resolução em degraus; se nem assim acompanhar, a pilha para como está
    medidos++; if (dt > 0.04) lentos++;   // 30 quadros por segundo ainda é bom
    if (medidos < 12) return;
    if (lentos > 8) { if (dpr > 0.8) { dpr = Math.max(0.8, dpr * 0.6); redimensionar(); } else { rodar(false); parada = true; dpr = PONTOS; redimensionar(); } }
    medidos = lentos = 0;
  }
  function rodar(sim) {
    if (sim === rodando || parada) return;
    rodando = sim; antes = performance.now(); medidos = lentos = 0; renderer.setAnimationLoop(sim ? laco : null);
  }
  function desligar() { rodar(false); renderer.dispose(); }

  redimensionar();
  for (let i = 0; i < 240; i++) avancar(1 / 60);
  await renderer.compileAsync(cena, camera);
  renderer.render(cena, camera);
  return {
    redimensionar, rodar, desligar,
    ponteiro(px, py) {
      const [x, y] = noPlano(px, py);
      if (mouse.dentro) { mouse.vx += (x - mouse.x) * 0.5; mouse.vy += (y - mouse.y) * 0.5; }
      mouse.x = x; mouse.y = y; mouse.dentro = true;
    },
    sairPonteiro() { mouse.dentro = false; },
  };
}
