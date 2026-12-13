// Presets de iluminação. Intensidades físicas (three r169); o estilo multiplica tudo por luz.mult.
// props de toda luz: intensidade (multiplicador), pisca (0..1, falha de lâmpada).
import * as THREE from 'three';
import { ruido, clamp } from './util.js';

const PRESETS = {
  'noite-azul': { tipo: 'hemi', ceu: '#3b4d70', chao: '#07080a', intensidade: 0.35 },
  'luar': { tipo: 'direcional', cor: '#8ea6d4', intensidade: 0.9, pos: [-4, 5, 2], alvo: [0, 0, 0], sombra: true },
  'fresta-quente': { tipo: 'spot', cor: '#e2a25e', intensidade: 9, angulo: 38, penumbra: 0.7, distancia: 9, sombra: true },
  'ponto-quente': { tipo: 'ponto', cor: '#e0a060', intensidade: 2.5, distancia: 6 },
  'poste-sodio': { tipo: 'spot', cor: '#f0a54a', intensidade: 25, angulo: 30, penumbra: 0.5, distancia: 20, sombra: true },
  'tv-azul': { tipo: 'ponto', cor: '#9fb4d6', intensidade: 1.5, distancia: 5 },
  'preenchimento': { tipo: 'ambiente', cor: '#202836', intensidade: 0.25 },
};

export function criarLuz(ctx, spec) {
  const s = { ...(PRESETS[spec.preset] ?? {}), ...spec };
  const I = (s.intensidade ?? 1) * ctx.multLuz;
  let L;
  if (s.tipo === 'hemi') L = new THREE.HemisphereLight(s.ceu, s.chao, I);
  else if (s.tipo === 'ambiente') L = new THREE.AmbientLight(s.cor, I);
  else if (s.tipo === 'direcional') L = new THREE.DirectionalLight(s.cor, I);
  else if (s.tipo === 'ponto') L = new THREE.PointLight(s.cor, I, s.distancia ?? 8, 2);
  else L = new THREE.SpotLight(s.cor, I, s.distancia ?? 10, (s.angulo ?? 35) * Math.PI / 180, s.penumbra ?? 0.6, 2);
  L.userData.nominal = I;
  if (s.volume && L.isSpotLight) { L.userData.volume = true; L.userData.volume_mult = s.volume === true ? 1 : s.volume; } // feixe na neblina volumétrica (03/12, opcional)
  if (s.pos) L.position.set(...s.pos);
  if (L.target && s.alvo) { L.target.position.set(...s.alvo); ctx.scene.add(L.target); }
  if (s.sombra && L.shadow) {
    L.castShadow = true; const r = ctx.sombraRes; L.shadow.mapSize.set(r, r); L.shadow.bias = s.bias ?? -0.0015; L.shadow.normalBias = 0.02;
    if (L.isDirectionalLight) { const A = s.area ?? 6; Object.assign(L.shadow.camera, { left: -A, right: A, top: A, bottom: -A, near: 0.5, far: s.sombra_far ?? 25 }); } // area/sombra_far: opcionais (28/11), padrão igual ao anterior
    if (L.isSpotLight || L.isPointLight) L.shadow.camera.near = 0.05;
  }
  let mult = 1, pisca = 0;
  return {
    obj: L, luz: L, spec: s,
    props: { intensidade: (v) => (mult = v), pisca: (v) => (pisca = v) },
    tick: (t) => { const f = pisca > 0 ? clamp(1 - pisca * (ruido(t * 20, 3) > 0 ? 1 : 0.1)) : 1; L.intensity = I * mult * f; },
  };
}
export { PRESETS as PRESETS_LUZ };
