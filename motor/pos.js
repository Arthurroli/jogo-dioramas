// Origem das quatro paletas clássicas: kiselas/every-frame-is-code, runtime/pixel.js (MIT).
// Distância RGB sRGB; constantes desenroladas pelo compilador, sem textura ou passe extra.
export const PALETAS = Object.freeze({
  pico8: '000000 1d2b53 7e2553 008751 ab5236 5f574f c2c3c7 fff1e8 ff004d ffa300 ffec27 00e436 29adff 83769c ff77a8 ffccaa',
  sweetie16: '1a1c2c 5d275d b13e53 ef7d57 ffcd75 a7f070 38b764 257179 29366f 3b5dc9 41a6f6 73eff7 f4f4f4 94b0c2 566c86 333c57',
  gameboy: '0f380f 306230 8bac0f 9bbc0f',
  cga: '000000 55ffff ff55ff ffffff',
  'breu-fosforo': '020604 06120b 0b2415 123c22 1e5c32 38854a 64af70 a6d49b',
  'breu-vhs': '080c18 17213b 29375a 455271 68647d 977d96 b4a1b1 d8c4b6 553746 83544e b67e65 e5b58c',
});
export function resolverPaleta(valor) {
  if (valor == null) return null;
  const cores = typeof valor === 'string' && Object.hasOwn(PALETAS, valor) ? PALETAS[valor].split(' ') : valor;
  if (!Array.isArray(cores) || !cores.length || cores.length > 32 || cores.some(c => typeof c !== 'string' || !/^#?[0-9a-f]{6}$/i.test(c)))
    throw new Error('retro.paleta: nome conhecido ou lista de 1–32 cores #RRGGBB');
  return cores.map(c => c.replace(/^#/, '').toLowerCase());
}
export function shaderPaleta(frag, valor) {
  const cores = resolverPaleta(valor);
  if (!cores) return frag;
  const vec = c => 'vec3(' + [0,2,4].map(i => (parseInt(c.slice(i,i+2),16)/255).toFixed(9)).join(',') + ')';
  const busca = cores.map(c => `{ vec3 q=${vec(c)}; vec3 d=pc-q; float dd=dot(d,d); if(dd<melhor){ melhor=dd; escolhida=q; } }`).join('\n');
  return frag.replace('  gl_FragColor =', `  vec3 pc=clamp(c,0.0,1.0), escolhida=vec3(0.0); float melhor=1e9;\n${busca}\n  c=escolhida;\n  gl_FragColor =`);
}

// Pós-processamento num passe só (leve): profundidade de campo pelo buffer de profundidade, tonemapping ACES,
// grade de cor, vinheta, grão, aberração leve e modos "retro" (pixel + paleta + pontilhado) e "cctv" (linhas de varredura).
import * as THREE from 'three';
import { KitLuz } from './kit-luz.js';

const FRAG = `
precision highp float;
uniform sampler2D tCor, tProf; uniform vec2 res, retroRes;
uniform float faixas, lente, near, far, foco, abertura, maxR, grao, vinheta, sat, contraste, expo, aberr, seed, niveis, dither, retro, scan, mono, matiz, contorno, borda;
uniform vec3 tinta, lift;
varying vec2 vUv;
const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
const vec2 POI[12] = vec2[12](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),
  vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float linZ(vec2 uv){ float d = texture(tProf, uv).x; float z = d*2.0-1.0; return 2.0*near*far/(far+near-z*(far-near)); }
float coc(vec2 uv){ float z = linZ(uv); return clamp(abs(z-foco)/max(z,0.05)*abertura, 0.0, 1.0); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(vec3(0.0031308), c)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + seed*0.137)*43758.5453); }
void main(){
  vec2 uv = vUv;
  if (lente > 0.0) { vec2 d = uv-0.5; d.x *= res.x/res.y; float r2 = dot(d,d); float k = (1.0+lente*r2)/(1.0+lente*0.25*(1.0+res.x*res.x/(res.y*res.y))); d *= k; d.x *= res.y/res.x; uv = 0.5+d; }
  if (retro > 0.5) uv = (floor(uv*retroRes)+0.5)/retroRes;
  float c0 = abertura > 0.0 ? coc(uv) : 0.0;
  vec3 c;
  if (c0 > 0.03) {
    vec3 soma = texture(tCor, uv).rgb; float pes = 1.0;
    for (int i = 0; i < 12; i++) { vec2 o = POI[i]*c0*maxR/res; float w = max(coc(uv+o), 0.15); soma += texture(tCor, uv+o).rgb*w; pes += w; }
    c = soma/pes;
  } else if (aberr > 0.0) {
    vec2 d = (uv-0.5)*aberr; c = vec3(texture(tCor, uv+d).r, texture(tCor, uv).g, texture(tCor, uv-d).b);
  } else c = texture(tCor, uv).rgb;
  c = srgb(aces(c*expo));
  float l = dot(c, vec3(0.2126,0.7152,0.0722));
  c = mix(vec3(l), c, sat); if (mono > 0.0) c = mix(c, vec3(l)*vec3(0.85,1.0,0.88), mono);
  c = (c-0.5)*contraste + 0.5; c *= tinta; c += lift*(1.0-c);
  vec2 dv = vUv-0.5; c *= 1.0 - vinheta*dot(dv,dv)*2.4;
  vec2 gp = retro > 0.5 ? floor(vUv*retroRes) : floor(gl_FragCoord.xy);
  c += (hash(gp)-0.5)*grao;
  float fundoPx = retro > 0.5 && matiz > 0.0 ? step(0.99999, texture(tProf, uv).x) : 0.0;
  if (retro > 0.5 && matiz > 0.0 && fundoPx < 0.5) {
    float lm = dot(c, vec3(0.2126,0.7152,0.0722));
    c = mix(c, vec3(0.18,0.15,0.33), matiz*0.34*(1.0-smoothstep(0.05,0.6,lm)));
    c = mix(c, vec3(1.0,0.91,0.71), matiz*0.22*smoothstep(0.55,1.0,lm));
  }
  if (retro > 0.5 && (contorno > 0.0 || borda > 0.0)) {
    vec2 px = 1.0/retroRes; float z = linZ(uv), lim = max(0.12*z, 0.08);
    float zl = linZ(uv-vec2(px.x,0.0)), zr = linZ(uv+vec2(px.x,0.0)), zu = linZ(uv+vec2(0.0,px.y)), zd = linZ(uv-vec2(0.0,px.y));
    if (max(zl, zu) - z > lim) c = mix(c, vec3(1.0,0.91,0.71), borda*0.3);
    else if (max(max(zl,zr),max(zu,zd)) - z > lim) c *= mix(vec3(1.0), vec3(0.68,0.66,0.76), contorno);
  }
  if (retro > 0.5) { ivec2 b = ivec2(mod(floor(vUv*retroRes), 4.0)); float bv = (BAYER[b.y*4+b.x]/16.0 - 0.5)*(1.0-fundoPx); c = floor(c*niveis + 0.5 + bv*dither)/niveis; }
  if (scan > 0.0) c *= 1.0 - scan*(0.5+0.5*sin(vUv.y*res.y*1.6));
  if (faixas > 0.0 && abs(vUv.y-0.5) > 0.5*(res.x/res.y)/faixas) c = vec3(0.0); // faixas de cinema (03/12)
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

export class Pos {
  constructor(renderer, W, H, p = {}) {
    this.r = renderer; this.p = p;
    const retro = !!p.retro;
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: retro ? 0 : (p.msaa ?? 4), depthTexture: new THREE.DepthTexture(W, H), minFilter: retro ? THREE.NearestFilter : THREE.LinearFilter, magFilter: retro ? THREE.NearestFilter : THREE.LinearFilter });
    this.rt.depthTexture.type = THREE.UnsignedIntType;
    this.u = {
      tCor: { value: this.rt.texture }, tProf: { value: this.rt.depthTexture }, res: { value: new THREE.Vector2(W, H) },
      retroRes: { value: new THREE.Vector2(...(p.retro?.res ?? [320, 180])) }, near: { value: 0.05 }, far: { value: 60 }, foco: { value: 3 },
      abertura: { value: p.dof ?? 0 }, lente: { value: p.lente ?? 0 }, faixas: { value: p.faixas ?? 0 }, maxR: { value: (p.dof_raio ?? 7) * H / 540 }, grao: { value: p.grao ?? 0.04 }, vinheta: { value: p.vinheta ?? 0.4 },
      sat: { value: p.saturacao ?? 0.8 }, contraste: { value: p.contraste ?? 1.08 }, expo: { value: p.exposicao ?? 1 }, aberr: { value: p.aberracao ?? 0 },
      seed: { value: 0 }, niveis: { value: p.retro?.niveis ?? 32 }, dither: { value: p.retro?.dither ?? 1 }, retro: { value: retro ? 1 : 0 }, matiz: { value: p.retro?.matiz ?? 0 }, contorno: { value: p.retro?.contorno ?? 0 }, borda: { value: p.retro?.borda ?? 0 },
      scan: { value: p.scan ?? 0 }, mono: { value: p.mono ?? 0 }, tinta: { value: new THREE.Vector3(...(p.tinta ?? [1, 1, 1])) }, lift: { value: new THREE.Vector3(...(p.lift ?? [0, 0, 0])) },
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.u, glslVersion: null, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FRAG,
    }));
    if (p.retro && p.retro.paleta != null) this.quad.material.fragmentShader = shaderPaleta(FRAG, p.retro.paleta);
    if (p.vinheta_topo > 0) {
      const material = this.quad.material;
      this.u.vinhetaTopo = { value: p.vinheta_topo };
      material.fragmentShader = material.fragmentShader
        .replace('varying vec2 vUv;', 'varying vec2 vUv; uniform float vinhetaTopo;')
        .replace('vec2 gp =', 'c *= 1.0 - vinhetaTopo * smoothstep(0.52, 1.0, vUv.y) * smoothstep(0.12, 0.5, abs(dv.x));\n  vec2 gp =');
    }
    this.cena = new THREE.Scene(); this.cena.add(this.quad); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    if (p.bloom || p.lut) this.kitLuz = new KitLuz(this, W, H, p);
    this.ready = this.kitLuz?.ready ?? Promise.resolve();
  }
  render(scene, camera, quadro, foco) {
    this.u.near.value = camera.near; this.u.far.value = camera.far; this.u.foco.value = foco; this.u.seed.value = quadro % 97;
    if (this.kitLuz) return this.kitLuz.render(scene, camera);
    this.r.setRenderTarget(this.rt); this.r.render(scene, camera);
    this.r.setRenderTarget(null); this.r.render(this.cena, this.cam);
  }
}
