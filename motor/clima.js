// Efeitos ambientais determinísticos (mesmo t → mesmo quadro): poeira no feixe, feixe volumétrico, chuva, fumaça.
import * as THREE from 'three';
import { rng } from './util.js';

/** Poeira suspensa. Se `feixe` aponta uma luz spot, a poeira só brilha dentro do cone (como na vida real). */
export function poeira(ctx, s) {
  const n = s.n ?? 500, r = rng(s.seed ?? 9), [cx, cy, cz] = s.centro ?? [0, 1.3, 0], [sx, sy, sz] = s.tamanho ?? [2, 2, 2];
  const base = new Float32Array(n * 3), fase = new Float32Array(n);
  for (let i = 0; i < n; i++) { base[i * 3] = cx + (r() - 0.5) * sx; base[i * 3 + 1] = cy + (r() - 0.5) * sy; base[i * 3 + 2] = cz + (r() - 0.5) * sz; fase[i] = r() * 100; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
  geo.setAttribute('fase', new THREE.BufferAttribute(fase, 1));
  const u = { t: { value: 0 }, origem: { value: new THREE.Vector3() }, dir: { value: new THREE.Vector3(0, -1, 0) }, cosAng: { value: -2 }, brilho: { value: s.brilho ?? 1 }, cor: { value: new THREE.Color(s.cor ?? '#e8d2b0') }, tam: { value: (s.tamanho_px ?? 2.2) * ctx.H / 540 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float fase; uniform float t, tam; varying float vLuz; uniform vec3 origem, dir; uniform float cosAng;
      void main(){ vec3 p = position + vec3(sin(t*0.21+fase)*0.06, sin(t*0.13+fase*1.7)*0.05 - mod(t*0.012+fase*0.01,0.02), cos(t*0.17+fase)*0.06);
        vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv;
        vec3 d = normalize(p - origem); float c = dot(d, normalize(dir));
        vLuz = cosAng < -1.0 ? 0.35 : smoothstep(cosAng, cosAng + 0.06, c) / (1.0 + 0.15*distance(p, origem));
        vLuz *= 0.6 + 0.4*sin(fase*3.0 + t*1.3);
        gl_PointSize = tam * (2.0 / -mv.z); }`,
    fragmentShader: `uniform vec3 cor; uniform float brilho; varying float vLuz;
      void main(){ float d = length(gl_PointCoord-0.5); if(d>0.5) discard; gl_FragColor = vec4(cor*brilho*vLuz*(1.0-d*2.0), 1.0); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  return {
    obj: pts, props: { brilho: (v) => (u.brilho.value = (s.brilho ?? 1) * v) },
    tickCamera: (t) => {
      u.t.value = t;
      const L = s.feixe && ctx.luzes[s.feixe];
      if (L && L.isSpotLight) { L.getWorldPosition(u.origem.value); const alvo = new THREE.Vector3(); L.target.getWorldPosition(alvo); u.dir.value.copy(alvo).sub(u.origem.value); u.cosAng.value = Math.cos(L.angle); }
    },
  };
}

/** Feixe volumétrico barato: cone aditivo que acompanha uma luz spot (fresta, lanterna, poste). */
export function feixe(ctx, s) {
  const comp = s.comprimento ?? 4;
  const geo = new THREE.ConeGeometry(1, 1, 32, 1, true); geo.translate(0, -0.5, 0); geo.rotateX(-Math.PI / 2);
  const u = { cor: { value: new THREE.Color(s.cor ?? '#e2a25e') }, forca: { value: s.forca ?? 0.12 }, t: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying float vAlong; varying vec3 vN; varying vec3 vV; void main(){ vAlong = -position.z; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 cor; uniform float forca, t; varying float vAlong; varying vec3 vN; varying vec3 vV;
      void main(){ float borda = pow(abs(dot(vN, vV)), 2.0); float a = forca * borda * pow(1.0 - clamp(vAlong,0.0,1.0), 1.6) * (0.85+0.15*sin(t*0.7+vAlong*6.0)); gl_FragColor = vec4(cor*a, 1.0); }`,
  });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = 5; m.frustumCulled = false;
  let mult = 1;
  return {
    obj: m, props: { forca: (v) => (mult = v) },
    tickCamera: (t) => {
      u.t.value = t; const L = ctx.luzes[s.luz]; if (!L) return;
      const o = new THREE.Vector3(), a = new THREE.Vector3(); L.getWorldPosition(o); L.target.getWorldPosition(a);
      const r = Math.tan(L.angle) * comp; m.position.copy(o); m.lookAt(a); m.scale.set(r, r, comp);
      const ref = s.ref ?? (L.userData.nominal || 1);   // fixa: não depende do primeiro quadro avaliado (revisão N4)
      u.forca.value = (s.forca ?? 0.12) * mult * Math.min(1.5, L.intensity / Math.max(1e-3, ref));
    },
  };
}

/** Chuva: traços caindo numa caixa (normalmente atrás de uma janela). */
export function chuva(ctx, s) {
  const n = s.n ?? 600, r = rng(s.seed ?? 3), [cx, cy, cz] = s.centro ?? [0, 1.5, 0], [sx, sy, sz] = s.tamanho ?? [3, 3, 2];
  const base = Array.from({ length: n }, () => [cx + (r() - 0.5) * sx, r(), cz + (r() - 0.5) * sz, 0.7 + r() * 0.6]);
  const pos = new Float32Array(n * 6), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const ls = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: s.cor ?? '#8a9ab5', transparent: true, opacity: s.opacidade ?? 0.35 }));
  ls.frustumCulled = false; if (s.pai) s.pai.add(ls);
  const tick = (t) => {
    for (let i = 0; i < n; i++) {
      const [x, f, z, v] = base[i]; const y = cy + sy / 2 - (((f + t * v * 2.4) % 1) * sy);
      pos.set([x, y, z, x - 0.01, y - 0.12, z], i * 6);
    }
    geo.attributes.position.needsUpdate = true;
  };
  return { obj: ls, props: {}, tick };
}

/** Fumaça / névoa baixa: sprites grandes, lentos, translúcidos. */
export function fumaca(ctx, s) {
  const n = s.n ?? 14, r = rng(s.seed ?? 12), g = new THREE.Group(), [cx, cy, cz] = s.centro ?? [0, 0.3, 0], [sx, sz] = s.area ?? [3, 3];
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
  const tx = new THREE.CanvasTexture(cv);
  const sps = Array.from({ length: n }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, color: s.cor ?? '#6c7686', transparent: true, opacity: s.opacidade ?? 0.12, depthWrite: false })); const sc = (1 + r() * 1.5) * (s.escala ?? 1); m.scale.set(sc, sc * (s.altura_relativa ?? 0.6), 1); m.userData = [cx + (r() - 0.5) * sx, cy + r() * 0.3, cz + (r() - 0.5) * sz, r() * 6]; g.add(m); return m; });
  return { obj: g, props: {}, tick: (t) => sps.forEach((m) => { const [x, y, z, f] = m.userData; m.position.set(x + Math.sin(t * 0.07 + f) * 0.4, y + Math.sin(t * 0.05 + f) * 0.05, z + Math.cos(t * 0.06 + f) * 0.3); m.material.rotation = f + t * 0.03; }) };
}

export function particulas_ceu(ctx, s) {
  const g = new THREE.Group();
  const po = poeira(ctx, { cor: '#b4a1b1', ...s.poeira });
  const nevoa = fumaca(ctx, { cor: '#68647d', ...s.nevoa });
  const nuvens = fumaca(ctx, { cor: '#455271', centro: [0, 11, -18], area: [16, 8],
    escala: 4, altura_relativa: 0.32, ...s.nuvens });
  g.add(po.obj, nevoa.obj, nuvens.obj);
  const vento = s.vento ?? 0.16;
  return {
    obj: g,
    tick(t) {
      nevoa.tick(t);
      nuvens.tick(t);
      // Deriva independente em altitude, com profundidade testada contra os telhados.
      nuvens.obj.position.x = vento * t;
    },
    tickCamera: po.tickCamera,
  };
}

export const CLIMA = { poeira, feixe, chuva, fumaca, particulas_ceu };
// FogExp2 com densidade adicional junto ao piso, avaliada por fragmento.
export function aplicarNeblinaEmAltura(scene, { topo, reforco }) {
  const materiais = new Set();
  scene.traverse(({ material }) => {
    for (const m of Array.isArray(material) ? material : [material]) {
      if (m?.fog && !m.isShaderMaterial) materiais.add(m);
    }
  });
  for (const material of materiais) {
    const compilar = material.onBeforeCompile;
    const chave = material.customProgramCacheKey();
    material.customProgramCacheKey = () => chave + '|neblina-altura';
    material.onBeforeCompile = function (shader, renderer) {
      compilar.call(this, shader, renderer);
      shader.uniforms.neblinaTopo = { value: topo };
      shader.uniforms.neblinaReforco = { value: reforco };
      shader.vertexShader = 'varying float neblinaY;\n' + shader.vertexShader.replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\nneblinaY = (modelMatrix * vec4(transformed, 1.0)).y;',
      );
      shader.fragmentShader = 'varying float neblinaY;\nuniform float neblinaTopo, neblinaReforco;\n' +
        shader.fragmentShader.replace('#include <fog_fragment>', `
        #if defined(USE_FOG) && defined(FOG_EXP2)
          float juntoAoPiso = 1.0 - smoothstep(0.0, neblinaTopo, neblinaY);
          float distanciaOptica = fogDensity * (1.0 + neblinaReforco * juntoAoPiso) * vFogDepth;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - exp(-distanciaOptica * distanciaOptica));
        #else
          #include <fog_fragment>
        #endif`);
    };
  }
}
