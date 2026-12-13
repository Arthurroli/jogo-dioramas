// Recursos BAIXADOS da biblioteca (experimental/studio3d/biblioteca, licenças nas fichas): texturas PBR, modelos glTF e
// personagens com animação. Tudo é pré-carregado ANTES da cena ficar pronta → o render continua determinístico.
// Na cena: material {"tex": "pbr:old_wood_floor"}; objeto {"tipo": "modelo", "arquivo": "Rockingchair_01"};
// ator {"tipo": "humano", "modelo": "Superhero_Male_FullBody", "cabelo": "Hair_SimpleParted"}.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneEsqueleto } from 'three/addons/utils/SkeletonUtils.js';

const texturas = new Map(), modelos = new Map(), imagens = new Map();
const MAPAS = { map: 'cor.jpg', normalMap: 'normal.jpg', roughnessMap: 'rugosidade.jpg' };
const PERS = '../biblioteca/personagens/quaternius/base/';
export const ANIMACOES = '../biblioteca/personagens/quaternius/animacoes/UAL1_Standard.glb';

export function caminhoModelo(nome) {
  if (nome.startsWith('Superhero_')) return `${PERS}Base Characters/Godot - UE/${nome}.gltf`;
  if (/^(Hair_|Eyebrows_)/.test(nome)) return `${PERS}Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/${nome}.gltf`;
  if (nome === 'UAL1_Standard') return ANIMACOES;
  if (nome.endsWith('.glb')) return `../biblioteca/modelos/${nome}`;   // ex.: 'lampiao_forma/modelo.glb' (gerado pelo forma)
  return `../biblioteca/modelos/${nome}/modelo.gltf`;
}

/** Varre a cena e lista o que precisa ser carregado. */
export function coletar(no, acc = { tex: new Set(), mod: new Set() }) {
  if (typeof no === 'string') { if (no.startsWith('pbr:')) acc.tex.add(no.slice(4)); if (no.startsWith('img:')) (acc.img ??= new Set()).add(no.slice(4)); return acc; }
  if (Array.isArray(no)) { no.forEach((x) => coletar(x, acc)); return acc; }
  if (no && typeof no === 'object') {
    if ((no.tipo === 'modelo' || no.tipo === 'navio_modelo' || no.tipo === 'destroco_partido') && no.arquivo) acc.mod.add(no.arquivo);
    if (no.tipo === 'humano') { acc.mod.add(no.modelo ?? 'Superhero_Male_FullBody'); if (no.cabelo) acc.mod.add(no.cabelo); acc.mod.add('UAL1_Standard'); }
    Object.values(no).forEach((x) => coletar(x, acc));
  }
  return acc;
}

export async function precarregar({ tex, mod, img }, renderer) {
  const tl = new THREE.TextureLoader(), gl = new GLTFLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tarefas = [];
  for (const id of tex) for (const [k, arq] of Object.entries(MAPAS)) {
    tarefas.push(tl.loadAsync(`../biblioteca/texturas/${id}/${arq}`).then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (k === 'map') t.colorSpace = THREE.SRGBColorSpace;
      texturas.set(`${id}|${k}`, t);
    }).catch(() => console.warn(`textura ausente: ${id}/${arq}`)));
  }
  for (const arq of img ?? []) tarefas.push(tl.loadAsync('/' + arq.replace(/^\/+/, '')).then((t) => imagens.set(arq, t.image))); // imagem própria (ex.: quadro-herói) para telas
  for (const nome of mod) tarefas.push(gl.loadAsync(encodeURI(caminhoModelo(nome))).then((g) => modelos.set(nome, g)));
  await Promise.all(tarefas);
  // envia texturas à GPU agora (o 1º quadro não depende de upload assíncrono)
  for (const t of texturas.values()) renderer.initTexture(t);
}

/** Mapas PBR de uma textura baixada, com repetição própria (clones compartilham a imagem). */
export function pbr(id, rep = [1, 1]) {
  const r = {};
  for (const k of Object.keys(MAPAS)) { const t = texturas.get(`${id}|${k}`); if (t) { const c = t.clone(); c.repeat.set(...rep); c.needsUpdate = true; r[k] = c; } }
  if (!r.map) throw new Error(`textura não carregada: ${id} (está em biblioteca/texturas?)`);
  return r;
}

/** Cópia independente de um modelo (com esqueleto, se houver) + as animações dele. */
export function modelo(nome) {
  const g = modelos.get(nome); if (!g) throw new Error(`modelo não carregado: ${nome}`);
  return { cena: cloneEsqueleto(g.scene), animacoes: g.animations };
}

/** Imagem própria pré-carregada ('img:<caminho a partir da raiz do motor>'), para desenhar em canvas (tela do CRT). */
export function imagem(arq) { const i = imagens.get(arq); if (!i) throw new Error(`imagem não carregada: ${arq}`); return i; }
