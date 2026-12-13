// Vila do rio V3 (Claude, 04/12/2026) — refeita do zero "pensando como o dev do jogo" do clipe do X (@wherewatergoes):
// um NÍVEL desenhado (não espalhado): terreno esculpido com o rio afundado em barranco de degraus, grama verde só onde a
// vila mora (beira do rio, quintais), campo lilás liso subindo até a crista com o mar atrás; peças grandes e legíveis
// (telha canal em cilindros, copa de folhas desenhadas), luz da lua fria + ilhas quentes. Peças próprias, nada copiado.
// v3_terreno (guarda a altura em V3.altura) · v3_agua · v3_ceu · v3_casa · v3_arvore · v3_arbusto · v3_flores
// v3_tufos · v3_pedras · v3_vagalumes · v3_lampiao. Posição em `em` [x, z]; y sai do terreno.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './util.js';

const G = 3.06;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const sombra = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
function tex(w, h, pintar, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function dseg(px, pz, [ax, az], [bx, bz]) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, u = cl(((px - ax) * dx + (pz - az) * dz) / L2); return Math.hypot(px - ax - u * dx, pz - az - u * dz); }
const dlinha = (x, z, pts) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, dseg(x, z, pts[i], pts[i + 1])); return d; };
// polilinha suavizada (Chaikin) para rio e trilhas não ficarem em gomos
function suave(pts, n = 3) { let p = pts; for (let k = 0; k < n; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(p.at(-1)); p = q; } return p; }

// Altura do nível (preenchida por v3_terreno; as outras peças assentam nela)
export const V3 = { altura: () => G, rio: [], trilhas: [] };

let TX = null;
function texturas() {
  if (TX) return TX;
  const tabuas = tex(256, 256, (g, W, H) => { const r = rng(11); g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 32) { const v = 0.8 + r() * 0.25; g.fillStyle = `rgb(${220 * v | 0},${220 * v | 0},${220 * v | 0})`; g.fillRect(0, y, W, 29);
      g.fillStyle = 'rgba(30,30,30,0.75)'; g.fillRect(0, y + 29, W, 3); } });
  // telha canal: cilindro com degraus (cada telha mais escura embaixo, sombra na sobreposição)
  const telha = tex(64, 256, (g, W, H) => { for (let y = 0; y < H; y += 32) { const gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.75, '#d6d6d6'); gr.addColorStop(0.92, '#8a8a8a'); gr.addColorStop(1, '#4a4a4a'); g.fillStyle = gr; g.fillRect(0, y, W, 32); } });
  // folhas desenhadas (cinza; a cor vem do material): folhas pontudas sobrepostas com borda clara em cima
  const folhas = tex(512, 512, (g, W, H) => { const r = rng(17); g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H, L = 14 + r() * 16, a = -1.2 + r() * 2.4 - Math.PI / 2, v = 185 + r() * 70 | 0;
      for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { g.save(); g.translate(x + ox, y + oy); g.rotate(a);
        g.fillStyle = `rgb(${v * 0.55 | 0},${v * 0.55 | 0},${v * 0.55 | 0})`; g.beginPath(); g.ellipse(2, 3, L * 0.5, L * 0.22, 0, 0, 7); g.fill();
        g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-L * 0.5, 0); g.quadraticCurveTo(0, -L * 0.28, L * 0.5, 0); g.quadraticCurveTo(0, L * 0.22, -L * 0.5, 0); g.fill();
        g.strokeStyle = `rgba(255,255,255,0.35)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-L * 0.45, -1); g.quadraticCurveTo(0, -L * 0.24, L * 0.45, -1); g.stroke(); g.restore(); } } });
  const fumaca = tex(128, 128, (g) => { const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,255,255,0.85)'); rg.addColorStop(0.5, 'rgba(255,255,255,0.3)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128); }, false);
  const poca = tex(256, 256, (g) => { const rg = g.createRadialGradient(128, 128, 0, 128, 128, 128); rg.addColorStop(0, 'rgba(255,150,70,0.9)'); rg.addColorStop(0.35, 'rgba(255,120,50,0.4)'); rg.addColorStop(1, 'rgba(255,110,40,0)'); g.fillStyle = rg; g.fillRect(0, 0, 256, 256); }, false);
  const ponto = tex(64, 64, (g) => { const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.25, 'rgba(255,255,235,0.55)'); rg.addColorStop(1, 'rgba(255,255,220,0)'); g.fillStyle = rg; g.fillRect(0, 0, 64, 64); }, false);
  const pedra = tex(256, 256, (g, W, H) => { const r = rng(19); g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, W, H); for (let i = 0; i < 140; i++) { const v = 170 + r() * 80 | 0; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.beginPath(); g.ellipse(r() * W, r() * H, 6 + r() * 20, 4 + r() * 10, r() * 3, 0, 7); g.fill(); } });
  return (TX = { tabuas, telha, folhas, fumaca, poca, ponto, pedra });
}
function amassar(geo, r, f) { const p = geo.attributes.position, v = new THREE.Vector3(), mapa = new Map();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`; if (!mapa.has(k)) mapa.set(k, 1 + (r() - 0.5) * f); v.multiplyScalar(mapa.get(k)); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals(); return geo; }

export const PECAS_VILA3 = {
  // Terreno do nível. s.area [x0,x1,z0,z1] · s.passo · s.rio [[x,z]] (centro) · s.rio_largura (meia) · s.barranco (m) · s.degraus
  // s.crista {z0, z1, altura} · s.mar {z0, z1} (queda para o mar) · s.verdes [[x,z,raio]] · s.faixa_verde (m além do barranco)
  // s.trilhas [[pts, largura]] · cores: s.campo · s.grama · s.terra · s.rocha
  v3_terreno(ctx, s) {
    const [x0, x1, z0, z1] = s.area, W = x1 - x0, D = z1 - z0, P = s.passo ?? 0.4;
    const rio = suave(s.rio ?? [[0, 60], [0, -90]]), RW = s.rio_largura ?? 4, BK = s.barranco ?? 3.6, ND = s.degraus ?? 3;
    const cr = s.crista ?? { z0: -18, z1: -48, altura: 3.2 }, mar = s.mar ?? { z0: -64, z1: -80 };
    const trilhas = (s.trilhas ?? []).map(([p, w]) => [suave(p), w]);
    V3.rio = rio; V3.trilhas = trilhas; V3.rio_largura = RW;
    const base = (x, z) => G + 0.16 * (Math.sin(x * 0.21 + 1.3) * Math.sin(z * 0.17) + 0.5 * Math.sin(x * 0.53 + z * 0.41))
      + cr.altura * ss(cr.z0, cr.z1, z) * (0.55 + 0.45 * ss(-25, 15, x)) - 9 * ss(mar.z0, mar.z1, z);
    const fundo = G - 2.5;
    const altura = (x, z) => {
      let y = base(x, z); const d = dlinha(x, z, rio);
      if (d < RW) return fundo - 0.35 * (1 - d / RW);
      if (d < RW + BK) { const q = (d - RW) / BK * ND, k = Math.floor(q), f = q - k; const sm = (k + ss(0.45, 0.9, f)) / ND; y = fundo + (y - fundo) * sm; }
      return y;
    };
    V3.altura = altura;
    const geo = new THREE.PlaneGeometry(W, D, Math.round(W / P), Math.round(D / P)); geo.rotateX(-Math.PI / 2); geo.translate(x0 + W / 2, 0, z0 + D / 2);
    const p = geo.attributes.position, cor = new Float32Array(p.count * 3), rocha = new THREE.Color(s.rocha ?? '#c4c8de');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = altura(x, z); p.setY(i, y);
      const d = dlinha(x, z, rio), k = d > RW - 0.2 && d < RW + BK ? 1 : 0;   // parede do barranco = rocha clara
      const c = k ? rocha : new THREE.Color(1, 1, 1); cor.set([c.r, c.g, c.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(cor, 3)); geo.computeVertexNormals();
    // pintura do chão: campo lilás liso; grama verde na beira do rio e nos quintais; trilhas de terra clara
    const S = Math.min(28, 4096 / Math.max(W, D)), X = (x) => (x - x0) * S, Z = (z) => (z - z0) * S;
    const linha = (g, pts) => { g.beginPath(); g.moveTo(X(pts[0][0]), Z(pts[0][1])); for (const q of pts.slice(1)) g.lineTo(X(q[0]), Z(q[1])); g.stroke(); };
    const mapa = tex(Math.round(W * S), Math.round(D * S), (g, w, h) => {
      const r = rng(s.seed ?? 5); g.fillStyle = s.campo ?? '#7d80b8'; g.fillRect(0, 0, w, h);
      g.lineCap = g.lineJoin = 'round';
      g.save(); g.filter = `blur(${Math.round(S * 1.6)}px)`; g.fillStyle = g.strokeStyle = s.grama ?? '#4f8578';
      g.lineWidth = (RW + BK + (s.faixa_verde ?? 6)) * 2 * S; linha(g, rio);
      for (const [x, z, R] of s.verdes ?? []) { g.beginPath(); g.ellipse(X(x), Z(z), R * S, R * S * (0.75 + r() * 0.3), r() * 3, 0, 7); g.fill(); }
      g.restore();
      g.strokeStyle = s.rocha ?? '#c4c8de'; g.lineWidth = (RW + BK * 0.92) * 2 * S; linha(g, rio);   // barranco de pedra clara
      // variação baixa (o alvo é liso): manchas grandes muito suaves
      g.save(); g.filter = `blur(${Math.round(S * 2)}px)`;
      for (let i = 0; i < W * D / 60; i++) { g.fillStyle = r() < 0.5 ? 'rgba(20,24,60,0.06)' : 'rgba(200,210,255,0.05)'; g.beginPath(); g.arc(r() * w, r() * h, S * (1.5 + r() * 4), 0, 7); g.fill(); }
      g.restore();
      for (const [pts, lw = 1] of trilhas) for (const [k, c] of [[1.7, 'rgba(60,60,90,0.18)'], [1.0, s.terra ?? '#b9a9ab'], [0.55, 'rgba(225,208,196,0.6)']]) { g.strokeStyle = c; g.lineWidth = lw * k * S; linha(g, pts); }
    }, false);
    mapa.anisotropy = 16;
    const mat = new THREE.MeshStandardMaterial({ map: mapa, vertexColors: true, roughness: 0.95 });
    const m = sombra(new THREE.Mesh(geo, mat), false, true), grupo = new THREE.Group(); grupo.add(m);
    // blocos de pedra nos degraus do barranco (nível de jogo: degraus legíveis, não rampa lisa)
    if (s.blocos !== false) { const T = texturas(), r = rng(91), geoB = new RoundedBoxGeometry(1, 1, 1, 2, 0.22), pts = [];
      for (let i = 0; i < rio.length - 1; i++) { const [ax, az] = rio[i], [bx, bz] = rio[i + 1], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
        for (let u = 0; u < L; u += 0.95) for (const lado of [-1, 1]) for (let k = 0; k < ND; k++) { const d = RW + (k + 0.75) * BK / ND + (r() - 0.5) * 0.3, x = ax + (bx - ax) * u / L + nx * d * lado, z = az + (bz - az) * u / L + nz * d * lado;
          if (x < x0 || x > x1 || z < z0 || z > z1 || dlinha(x, z, rio) < d - 0.2) continue; pts.push([x, z, k]); } }
      const inst = new THREE.InstancedMesh(geoB, new THREE.MeshStandardMaterial({ color: s.cor_blocos ?? '#c8cce2', map: T.pedra, roughness: 0.9 }), pts.length); inst.castShadow = inst.receiveShadow = true;
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3();
      pts.forEach(([x, z], i) => { const t0 = 0.8 + r() * 0.6; E.set((r() - 0.5) * 0.2, r() * 6, (r() - 0.5) * 0.2); Q.setFromEuler(E); Sc.set(t0, 0.5 + r() * 0.5, t0 * (0.8 + r() * 0.4)); V.set(x, altura(x, z) + 0.05, z); inst.setMatrixAt(i, M.compose(V, Q, Sc)); });
      grupo.add(inst); }
    return { obj: grupo, props: {} };
  },

  // Água (rio e mar num plano só; o terreno esconde o resto). s.nivel · s.area · s.cor · s.brilho (cintilância)
  v3_agua(ctx, s) {
    const [x0, x1, z0, z1] = s.area, r = rng(s.seed ?? 3);
    const base = tex(512, 512, (g, W, H) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.save(); g.filter = 'blur(4px)';
      for (let i = 0; i < 200; i++) { const v = 200 + r() * 55 | 0; g.fillStyle = `rgba(${v - 40},${v - 20},${v},0.5)`; g.beginPath(); g.ellipse(r() * W, r() * H, 10 + r() * 40, 3 + r() * 6, 0, 0, 7); g.fill(); } g.restore(); });
    const brilho = tex(512, 512, (g, W, H) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); for (let i = 0; i < 520; i++) { const a = r(); g.fillStyle = `rgba(255,255,255,${0.3 + a * 0.7})`; g.fillRect(r() * W, r() * H, 1 + a * 2.2, 1 + a * 1.2); } });
    const rep = [(x1 - x0) / 9, (z1 - z0) / 9]; base.repeat.set(...rep); brilho.repeat.set(rep[0] * 1.3, rep[1] * 1.3);
    const mat = new THREE.MeshStandardMaterial({ color: s.cor ?? '#4a6cc0', map: base, emissive: s.tom ?? '#cfe0ff', emissiveMap: brilho, emissiveIntensity: s.brilho ?? 0.9, roughness: 0.92, metalness: 0 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, s.nivel ?? G - 2.2, (z0 + z1) / 2); m.receiveShadow = true;
    return { obj: m, props: {}, tick(t) { base.offset.set(t * 0.012, -t * 0.03); brilho.offset.set(-t * 0.02, t * 0.05); mat.emissiveIntensity = (s.brilho ?? 0.9) * (0.85 + 0.15 * Math.sin(t * 3.1)); } };
  },

  // Céu: degradê azul-marinho com nuvens baixas claras perto do horizonte (sem neblina)
  v3_ceu(ctx, s) {
    const r = rng(s.seed ?? 7);
    const mapa = tex(2048, 1024, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, s.zenite ?? '#0f1434'); gr.addColorStop(0.42, s.meio ?? '#232a5a'); gr.addColorStop(0.5, s.horizonte ?? '#2c3266'); gr.addColorStop(1, '#1a1e40'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.save(); g.filter = 'blur(10px)'; for (let i = 0; i < 260; i++) { const y = H * (0.36 + Math.pow(r(), 0.6) * 0.135), x = r() * W, a = 0.05 + r() * 0.12;
        g.fillStyle = `rgba(120,130,190,${a * 0.9})`; g.beginPath(); g.ellipse(x, y, 40 + r() * 140, 8 + r() * 18, 0, 0, 7); g.fill(); g.fillStyle = `rgba(20,24,60,${a * 0.8})`; g.beginPath(); g.ellipse(x + 20, y + 12, 40 + r() * 120, 6 + r() * 12, 0, 0, 7); g.fill(); } g.restore(); }, false);
    mapa.wrapS = THREE.RepeatWrapping;
    const m = new THREE.Mesh(new THREE.SphereGeometry(s.raio ?? 600, 48, 24), new THREE.MeshBasicMaterial({ map: mapa, side: THREE.BackSide, fog: false, depthWrite: false }));
    m.renderOrder = -10; m.rotation.y = s.giro ?? 0;
    return { obj: m, props: {} };
  },

  // Casa de madeira com telhado de telha canal (cilindros), janelas quentes e chaminé com fumaça.
  // s.em [x,z] · s.largura (ao longo da cumeeira) · s.fundo · s.altura (parede) · s.giro (graus) · s.telha (cor) · s.parede (cor)
  // s.luz (0 = apagada) · s.janelas [[lado, u, v]] (lado 0 frente,1 trás,2 esq,3 dir; u -0.5..0.5; v altura 0..1) · s.porta (lado) · s.chamine · s.seed
  v3_casa(ctx, s) {
    const T = texturas(), r = rng(s.seed ?? 1), g = new THREE.Group(), [cx, cz] = s.em;
    const L = s.largura ?? 5, F = s.fundo ?? 4, A = s.altura ?? 2.4, inc = (s.inclinacao ?? 34) * Math.PI / 180, beiral = s.beiral ?? 0.55;
    const y0 = Math.min(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => V3.altura(cx + a * L / 2, cz + b * F / 2)));
    g.position.set(cx, y0 - 0.15, cz); g.rotation.y = (s.giro ?? 0) * Math.PI / 180;
    const tb = T.tabuas.clone(); tb.needsUpdate = true; tb.repeat.set(L / 2.2, A / 1.6);
    const parede = new THREE.MeshStandardMaterial({ color: s.parede ?? '#6e5c58', map: tb, roughness: 0.9 });
    const base = new THREE.MeshStandardMaterial({ color: '#8a8aa0', roughness: 1 });
    const fund = sombra(new THREE.Mesh(new THREE.BoxGeometry(L + 0.3, 0.5, F + 0.3), base)); fund.position.y = 0.1; g.add(fund);
    const corpo = sombra(new THREE.Mesh(new THREE.BoxGeometry(L, A, F), parede)); corpo.position.y = A / 2 + 0.3; g.add(corpo);
    // empena (triângulo) nas laterais
    const hR = Math.tan(inc) * F / 2, emp = new THREE.Shape([new THREE.Vector2(-F / 2, 0), new THREE.Vector2(F / 2, 0), new THREE.Vector2(0, hR)]);
    for (const sx of [-1, 1]) { const e = sombra(new THREE.Mesh(new THREE.ExtrudeGeometry(emp, { depth: 0.12, bevelEnabled: false }), parede)); e.rotation.y = Math.PI / 2; e.position.set(sx > 0 ? L / 2 - 0.12 : -L / 2, A + 0.3, 0); g.add(e); }
    // telhado: duas águas, cada uma coberta de telhas canal (meio cilindro) descendo da cumeeira
    const corT = new THREE.Color(s.telha ?? '#a04c68'), lado = F / 2 / Math.cos(inc) + beiral, rt = s.raio_telha ?? 0.17;
    const tt = T.telha.clone(); tt.needsUpdate = true; tt.repeat.set(1, lado / 0.42);
    const matT = new THREE.MeshStandardMaterial({ color: corT, map: tt, roughness: 0.45 });
    const geoT = new THREE.CylinderGeometry(rt, rt, lado, 8, 1, true, -Math.PI / 2, Math.PI); // meio cilindro com a barriga para cima (+z local)
    const nCol = Math.floor((L + beiral * 2) / (rt * 1.9)), inst = new THREE.InstancedMesh(geoT, matT, nCol * 2); inst.castShadow = true; inst.receiveShadow = true;
    const debaixo = new THREE.MeshStandardMaterial({ color: corT.clone().multiplyScalar(0.35), roughness: 1, side: THREE.DoubleSide });
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3(1, 1, 1); let n = 0;
    for (const sz of [-1, 1]) {
      const agua = new THREE.Group(); agua.position.set(0, A + 0.3 + hR, 0); agua.rotation.set(-(Math.PI / 2 - inc), sz > 0 ? 0 : Math.PI, 0, 'YXZ'); g.add(agua);
      // agua: y local desce pela água; a face de cima aponta para fora
      const placa = sombra(new THREE.Mesh(new THREE.PlaneGeometry(L + beiral * 2, lado), debaixo)); placa.position.set(0, -lado / 2, -0.03); agua.add(placa);
      agua.updateMatrix();
      for (let i = 0; i < nCol; i++) { const x = -(L / 2 + beiral) + rt + i * rt * 1.9;
        V.set(x, -lado / 2, 0).applyMatrix4(agua.matrix); Q.copy(agua.quaternion); Sc.set(1, 1, 1 + (r() - 0.5) * 0.1); inst.setMatrixAt(n++, M.compose(V, Q, Sc)); }
    }
    inst.count = n; g.add(inst);
    const cum = sombra(new THREE.Mesh(new THREE.CylinderGeometry(rt * 1.35, rt * 1.35, L + beiral * 2 + 0.1, 10), matT)); cum.rotation.z = Math.PI / 2; cum.position.y = A + 0.3 + hR + rt * 0.6; g.add(cum);
    // janelas e porta (quentes)
    const acesa = (s.luz ?? 2) > 0, vidro = new THREE.MeshBasicMaterial({ color: acesa ? '#ffbf6a' : '#2a2c40', toneMapped: false });
    const moldura = new THREE.MeshStandardMaterial({ color: '#3a2a22', roughness: 0.9 });
    const naParede = (ladoP, u, v, w, h, mat) => { const p = new THREE.Group(); const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.06), moldura), vi = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); vi.position.z = 0.035; p.add(fr, vi);
      const y = 0.3 + v * A; if (ladoP === 0) p.position.set(u * L, y, F / 2 + 0.02); if (ladoP === 1) { p.position.set(u * L, y, -F / 2 - 0.02); p.rotation.y = Math.PI; }
      if (ladoP === 2) { p.position.set(-L / 2 - 0.02, y, u * F); p.rotation.y = -Math.PI / 2; } if (ladoP === 3) { p.position.set(L / 2 + 0.02, y, u * F); p.rotation.y = Math.PI / 2; } g.add(p); return p; };
    for (const [ld, u, v] of s.janelas ?? [[0, -0.25, 0.55], [0, 0.25, 0.55]]) naParede(ld, u, v, 0.6, 0.7, vidro);
    if (s.porta != null) naParede(s.porta, s.porta_u ?? 0, 0.37, 0.8, 1.45, acesa ? new THREE.MeshBasicMaterial({ color: '#ff9e4a', toneMapped: false }) : moldura);
    if (acesa) { const l = new THREE.PointLight('#ffa860', (s.luz ?? 2) * ctx.multLuz, s.alcance ?? 7, 2); const ld = (s.janelas?.[0]?.[0]) ?? 0;
      l.position.set(ld === 2 ? -L / 2 - 1 : ld === 3 ? L / 2 + 1 : 0, 1.4, ld === 0 ? F / 2 + 1.2 : ld === 1 ? -F / 2 - 1.2 : 0); g.add(l); }
    let tick = null;
    if (s.chamine) { const pedra = new THREE.MeshStandardMaterial({ color: '#9a96a8', map: T.pedra, roughness: 1 }); const ch = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 0.6), pedra));
      ch.position.set(L * 0.25, A + 0.3 + hR * 0.7 + 0.5, -F * 0.12); g.add(ch);
      const fum = [], N = 9; for (let i = 0; i < N; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.fumaca, color: '#d8dcf0', transparent: true, depthWrite: false, opacity: 0 })); sp.renderOrder = 6; g.add(sp); fum.push(sp); }
      const top = ch.position.clone().add(new THREE.Vector3(0, 0.8, 0));
      tick = (t) => { fum.forEach((sp, i) => { const u = ((t * 0.22 + i / N) % 1); sp.position.set(top.x + u * 1.6 + Math.sin(t + i) * 0.1, top.y + u * 2.2, top.z - u * 0.4); sp.scale.setScalar(0.35 + u * 1.3); sp.material.opacity = 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.15)); }); }; tick(0); }
    return { obj: g, props: {}, tick };
  },

  // Árvore de copa redonda feita de bolhas com folhas desenhadas. s.em · s.altura · s.cor · s.copa (raio) · s.seed
  v3_arvore(ctx, s) {
    const T = texturas(), r = rng(s.seed ?? 31), g = new THREE.Group(), [x, z] = s.em, h = s.altura ?? 5, R = s.copa ?? h * 0.42;
    g.position.set(x, V3.altura(x, z), z);
    const tronco = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.14 * h / 5, 0.24 * h / 5, h * 0.6, 7), new THREE.MeshStandardMaterial({ color: '#4a3530', roughness: 1 }))); tronco.position.y = h * 0.3; g.add(tronco);
    const f = T.folhas.clone(); f.needsUpdate = true; f.repeat.set(2, 1.4);
    const mat = new THREE.MeshStandardMaterial({ color: s.cor ?? '#5b8a86', map: f, roughness: 0.7, emissive: new THREE.Color(s.cor ?? '#5b8a86').multiplyScalar(s.brilho ?? 0.12), emissiveMap: f });
    const nb = s.bolhas ?? 7;
    for (let i = 0; i < nb; i++) { const a = i / nb * 6.28 + r(), k = i === 0 ? 0 : 0.55, rr = R * (i === 0 ? 1 : 0.62 + r() * 0.2);
      const b = sombra(new THREE.Mesh(amassar(new THREE.IcosahedronGeometry(rr, 3), r, 0.12), mat)); b.position.set(Math.cos(a) * R * k, h * 0.62 + (i === 0 ? R * 0.2 : (r() - 0.3) * R * 0.6), Math.sin(a) * R * k); b.rotation.set(r() * 3, r() * 3, 0); g.add(b); }
    return { obj: g, props: {} };
  },

  // Arbusto baixo. s.em · s.raio · s.cor
  v3_arbusto(ctx, s) {
    const T = texturas(), r = rng(s.seed ?? 41), g = new THREE.Group(), [x, z] = s.em, R = s.raio ?? 0.8;
    g.position.set(x, V3.altura(x, z), z);
    const f = T.folhas.clone(); f.needsUpdate = true; const mat = new THREE.MeshStandardMaterial({ color: s.cor ?? '#a8b060', map: f, roughness: 0.85 });
    for (let i = 0; i < 4; i++) { const b = sombra(new THREE.Mesh(amassar(new THREE.IcosahedronGeometry(R * (0.6 + r() * 0.3), 2), r, 0.15), mat)); b.position.set((r() - 0.5) * R, R * 0.45, (r() - 0.5) * R); g.add(b); }
    return { obj: g, props: {} };
  },

  // Flores altas (espigas lilás, tipo tremoço). s.lista [[x, z, altura]] · s.cor
  v3_flores(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 51), c = s.cor ?? '#9a7cf0';
    const matF = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: s.brilho ?? 0.22, roughness: 0.6 });
    const matH = new THREE.MeshStandardMaterial({ color: '#2f4a4a', roughness: 1 });
    const bola = new THREE.IcosahedronGeometry(0.09, 1), folha = new THREE.ConeGeometry(0.05, 1, 4); folha.translate(0, 0.5, 0);
    let tot = 0; for (const [, , h = 1] of s.lista) tot += Math.ceil(h * 26) * 3;
    const fl = new THREE.InstancedMesh(bola, matF, tot), hs = new THREE.InstancedMesh(folha, matH, s.lista.length * 14);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(); let n = 0, m = 0;
    for (const [x0, z0, h = 1] of s.lista) for (let e = 0; e < 3; e++) { const x = x0 + (r() - 0.5) * 0.5, z = z0 + (r() - 0.5) * 0.5, y0 = V3.altura(x, z), hh = h * (0.7 + r() * 0.4), k = Math.ceil(hh * 26);
      for (let i = 0; i < k; i++) { const u = i / k, a = i * 2.4; V.set(x + Math.cos(a) * 0.08 * (1 - u), y0 + hh * 0.35 + u * hh * 0.65, z + Math.sin(a) * 0.08 * (1 - u)); S.setScalar(1.2 - u * 0.7); fl.setMatrixAt(n++, M.compose(V, Q.identity(), S)); }
      for (let i = 0; i < 4 && m < s.lista.length * 14; i++) { E.set((r() - 0.5) * 1.2, r() * 6, (r() - 0.5) * 1.2); Q.setFromEuler(E); V.set(x, y0, z); S.set(1, hh * 0.5, 1); hs.setMatrixAt(m++, M.compose(V, Q, S)); } }
    fl.count = n; hs.count = m; g.add(fl, hs);
    return { obj: g, props: {} };
  },

  // Tufos escuros espetados (campo) — esparsos. s.area · s.n · s.cor · s.evitar [[x,z,r]] · s.altura
  v3_tufos(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 61), [x0, x1, z0, z1] = s.area, N = s.n ?? 300, ev = s.evitar ?? [];
    const folha = new THREE.ConeGeometry(0.04, 1, 4); folha.translate(0, 0.5, 0);
    const lam = new THREE.InstancedMesh(folha, new THREE.MeshStandardMaterial({ color: s.cor ?? '#33405a', roughness: 1 }), N * 7); lam.receiveShadow = true;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(); let n = 0;
    const livre = (x, z) => !ev.some(([a, b, c]) => Math.hypot(x - a, z - b) < c) && dlinha(x, z, V3.rio) > V3.rio_largura + 0.6 && !V3.trilhas.some(([p, w]) => dlinha(x, z, p) < w * 0.9);
    for (let i = 0; i < N * 4 && n < N * 7 - 7; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (!livre(x, z)) continue; const h = (s.altura ?? 0.45) * (0.6 + r() * 0.8), y = V3.altura(x, z);
      for (let k = 0; k < 7; k++) { E.set((r() - 0.5) * 1.1, r() * 6, (r() - 0.5) * 1.1); Q.setFromEuler(E); S.set(1, h * (0.5 + r() * 0.6), 1); V.set(x + (r() - 0.5) * 0.1, y, z + (r() - 0.5) * 0.1); lam.setMatrixAt(n++, M.compose(V, Q, S)); }
      if (n >= N * 7 - 7) break; }
    lam.count = n; g.add(lam);
    return { obj: g, props: {} };
  },

  // Pedras claras arredondadas (blocos). s.lista [[x, z, tamanho]] · s.cor
  v3_pedras(ctx, s) {
    const T = texturas(), g = new THREE.Group(), r = rng(s.seed ?? 71), mat = new THREE.MeshStandardMaterial({ color: s.cor ?? '#c9cde2', map: T.pedra, roughness: 0.9 });
    for (const [x, z, t = 0.5] of s.lista) { const m = sombra(new THREE.Mesh(new RoundedBoxGeometry(t * (0.9 + r() * 0.5), t * (0.6 + r() * 0.5), t * (0.8 + r() * 0.4), 3, t * 0.18), mat));
      m.position.set(x, V3.altura(x, z) + t * 0.2, z); m.rotation.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3); g.add(m); }
    return { obj: g, props: {} };
  },

  // Vagalumes: pontinhos brancos subindo e piscando. s.n · s.area · s.altura [y0,y1] · s.tamanho
  v3_vagalumes(ctx, s) {
    const T = texturas(), r = rng(s.seed ?? 81), N = s.n ?? 200, [x0, x1, z0, z1] = s.area, [y0, y1] = s.altura ?? [0.2, 4];
    const base = [], pos = new Float32Array(N * 3), cor = new Float32Array(N * 3), c = new THREE.Color(s.cor ?? '#ffffff');
    for (let i = 0; i < N; i++) base.push({ x: x0 + r() * (x1 - x0), z: z0 + r() * (z1 - z0), y: r(), v: 0.05 + r() * 0.07, f: r() * 6.28, w: 0.6 + r() * 1.4, p: 1.5 + r() * 3 });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: T.ponto, size: s.tamanho ?? 0.16, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
    pts.renderOrder = 8; pts.frustumCulled = false;
    const tick = (t) => { for (let i = 0; i < N; i++) { const b = base[i], u = (b.y + t * b.v / (y1 - y0)) % 1, x = b.x + 0.35 * Math.sin(t * 0.5 * b.w + b.f), z = b.z + 0.35 * Math.cos(t * 0.4 * b.w + b.f);
      pos.set([x, V3.altura(b.x, b.z) + y0 + u * (y1 - y0), z], i * 3);
      const k = (0.35 + 0.65 * Math.max(0, Math.sin(t * 6.28 / b.p + b.f)) ** 2) * Math.min(1, u * 4, (1 - u) * 4) * (s.forca ?? 1.4); cor.set([c.r * k, c.g * k, c.b * k], i * 3); }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; };
    tick(0);
    return { obj: pts, props: {}, tick };
  },

  // Lampião no chão com luz quente espalhada na trilha. s.em [x,z] · s.intensidade · s.alcance · s.raio_poca · s.estica (poça alongada)
  v3_lampiao(ctx, s) {
    const T = texturas(), g = new THREE.Group(), [x, z] = s.em, y = V3.altura(x, z);
    const vidro = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), new THREE.MeshBasicMaterial({ color: '#ffc070', toneMapped: false })); vidro.position.set(x, y + 0.14, z); g.add(vidro);
    const I = (s.intensidade ?? 3) * ctx.multLuz, luz = new THREE.PointLight('#ffa04a', I, s.alcance ?? 6, 2); luz.position.set(x, y + 1.3, z); g.add(luz);
    const poca = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: T.poca, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: s.poca ?? 0.6, toneMapped: false }));
    poca.rotation.x = -Math.PI / 2; poca.rotation.z = (s.giro ?? 0) * Math.PI / 180; poca.scale.set(s.raio_poca ?? 3, (s.raio_poca ?? 3) * (s.estica ?? 1), 1); poca.position.set(x, y + 0.04, z); poca.renderOrder = 3; g.add(poca);
    return { obj: g, props: {}, tick(t) { luz.intensity = I * (0.94 + 0.04 * Math.sin(t * 9.1) + 0.02 * Math.sin(t * 23)); } };
  },
};
