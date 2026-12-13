import * as THREE from 'three';
import { rng } from './util.js';

const mapas = new Map();
const perfis = {
  reboco: { grao: [54, 54], relevo: 0.24, rough: 0.84, variacao: 0.22 },
  piso: { grao: [34, 34], relevo: 0.30, rough: 0.61, variacao: 0.40 },
  madeira: { grao: [48, 5], relevo: 0.22, rough: 0.62, variacao: 0.32 },
  metal: { grao: [38, 38], relevo: 0.14, rough: 0.53, variacao: 0.28 },
};

// Ruído periódico interpolado para que a repetição não crie degraus no bump.
function ruidoGrade(nx, ny, r) {
  const grade = Array.from({ length: nx * ny }, () => r() - 0.5);
  const valor = (x, y) => grade[(y % ny) * nx + x % nx];
  return (u, v) => {
    const x = Math.floor(u * nx), y = Math.floor(v * ny);
    const fx = u * nx - x, fy = v * ny - y;
    const a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy);
    const baixo = THREE.MathUtils.lerp(valor(x, y), valor(x + 1, y), a);
    const alto = THREE.MathUtils.lerp(valor(x, y + 1), valor(x + 1, y + 1), a);
    return THREE.MathUtils.lerp(baixo, alto, b);
  };
}

function mapaAcabamento(tipo, fisico) {
  const chave = `${tipo}|${fisico}`;
  if (mapas.has(chave)) return mapas.get(chave);
  const perfil = perfis[tipo];
  if (!perfil) throw Error(`acabamento.tipo desconhecido: ${tipo}`);
  const N = 512, r = rng(50 + Object.keys(perfis).indexOf(tipo));
  const grao = ruidoGrade(...perfil.grao, r), manchas = ruidoGrade(7, 7, r);
  const dados = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, fino = grao(u, v), largo = manchas(u, v);
      const i = (y * N + x) * 4;
      dados[i] = Math.round(255 * (0.5 + perfil.relevo * fino + 0.10 * largo));
      dados[i + 1] = Math.round(255 * (perfil.rough + perfil.variacao * (0.3 * fino + 0.7 * largo)));
      dados[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(dados, N, N);
  t.name = `acabamento:${chave}`;
  t.channel = fisico ? 1 : 0;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  mapas.set(chave, t);
  return t;
}

export function parametrosAcabamento({ tipo, bump = 0.02, metros }) {
  const mapa = mapaAcabamento(tipo, metros !== undefined);
  // Three lê a altura em R e a rugosidade em G.
  return { bumpMap: mapa, bumpScale: bump, roughnessMap: mapa, roughness: 1 };
}

export function uvMetricasCaixa(geo, metros) {
  if (!Number.isFinite(metros) || metros <= 0) throw Error('acabamento.metros deve ser positivo');
  const { width: w, height: h, depth: d } = geo.parameters;
  const uv = geo.attributes.uv.clone();
  for (const [face, grupo] of geo.groups.entries()) {
    const [u, v] = face < 2 ? [d, h] : face < 4 ? [w, d] : [w, h];
    for (const i of new Set(geo.index.array.slice(grupo.start, grupo.start + grupo.count))) {
      uv.setXY(i, uv.getX(i) * u / metros, uv.getY(i) * v / metros);
    }
  }
  geo.setAttribute('uv1', uv);
}

export function mascararAcabamento(m, { tipo, faixa, intensidade }, [w, h]) {
  const umidade = tipo === 'umidade';
  if (!umidade && tipo !== 'desgaste') throw Error(`acabamento.mascara.tipo desconhecido: ${tipo}`);
  const anterior = m.onBeforeCompile;
  const chave = m.customProgramCacheKey();
  const medidas = new THREE.Vector4(w / 2, h / 2, faixa, intensidade);
  m.onBeforeCompile = function(sh, renderer) {
    anterior.call(this, sh, renderer);
    sh.uniforms.acabMedidas = { value: medidas };
    sh.vertexShader = 'varying vec3 vAcabLocal;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvAcabLocal = position;');
    sh.fragmentShader = 'varying vec3 vAcabLocal; uniform vec4 acabMedidas;\n'
      + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        ${umidade ? `
        float borda = acabMedidas.z * (0.78 + 0.15*sin(vAcabLocal.z*8.0 + vAcabLocal.x*6.0)
          + 0.07*sin(vAcabLocal.z*21.0 + vAcabLocal.x*17.0));
        float mascara = 1.0 - smoothstep(0.015, borda, vAcabLocal.y + acabMedidas.y);
        diffuseColor.rgb *= 1.0 - mascara * acabMedidas.w;` : `
        float borda = acabMedidas.z * (0.78 + 0.22*sin(vAcabLocal.y*75.0));
        float altura = vAcabLocal.y + acabMedidas.y;
        float pega = smoothstep(0.62, 0.88, altura) * (1.0 - smoothstep(1.22, 1.52, altura));
        float mascara = (1.0 - smoothstep(0.0, borda, acabMedidas.x - abs(vAcabLocal.x))) * pega;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.7 + vec3(0.22, 0.15, 0.09),
          mascara * acabMedidas.w);`}`);
  };
  m.customProgramCacheKey = () => `${chave}|acabamento:${tipo}`;
}
