// Origem: Three.js r169 examples webgl_postprocessing_unreal_bloom e webgl_postprocessing_3dlut (MIT).
// Integração própria: mantém o RT/depth original para DOF e só aloca passes quando solicitados.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { LUTPass } from 'three/addons/postprocessing/LUTPass.js';
import { LUTCubeLoader } from 'three/addons/loaders/LUTCubeLoader.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';

export function faixa(v, padrao, min, max, nome) {
  const n = v === undefined ? padrao : Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${nome}: esperado ${min}..${max}`);
  return n;
}
export class KitLuz {
  constructor(pos, W, H, p) {
    this.pos = pos;
    if (p.bloom) {
      faixa(p.bloom.forca, 0.6, 0, 3, 'bloom.forca');
      faixa(p.bloom.raio, 0.35, 0, 1, 'bloom.raio');
      faixa(p.bloom.limiar, 1, 0, 10, 'bloom.limiar');
    }
    if (p.lut) faixa(p.lut.intensidade, 1, 0, 1, 'lut.intensidade');
    if (p.bloom && (p.bloom.forca ?? 0.6) > 0) {
      const b = p.bloom;
      this.bloom = new UnrealBloomPass(new THREE.Vector2(W, H),
        faixa(b.forca, 0.6, 0, 3, 'bloom.forca'), faixa(b.raio, 0.35, 0, 1, 'bloom.raio'),
        faixa(b.limiar, 1, 0, 10, 'bloom.limiar'));
      // Bloom soma no readBuffer: NÃO usar o RT com profundidade original (preserva DOF).
      this.corBloom = new THREE.WebGLRenderTarget(W, H, {type:THREE.HalfFloatType, depthBuffer:false});
      this.copia = new ShaderPass(CopyShader);
    }
    if (p.lut && (p.lut.intensidade ?? 1) > 0) {
      if (typeof p.lut.caminho !== 'string' || !p.lut.caminho.endsWith('.cube')) throw Error('lut.caminho: esperado arquivo .cube');
      this.lut = new LUTPass({intensity:faixa(p.lut.intensidade, 1, 0, 1, 'lut.intensidade')});
      // Dados do pos.js já estão em sRGB; impedir uma segunda conversão no intermediário.
      this.corPos = new THREE.WebGLRenderTarget(W, H, {type:THREE.HalfFloatType, depthBuffer:false});
      this.lut.renderToScreen = true;
      this.ready = this.carregarLut(p.lut.caminho);
    } else this.ready = Promise.resolve();
  }
  async carregarLut(caminho) {
    // O servidor legado aceita .json, mas não .cube. Sidecar contém o MESMO texto .cube,
    // sem mudar servidor/render nem liberar extensões: carregador continua LUTCubeLoader.
    let r = await fetch(caminho + '.json');
    let texto;
    if (r.ok) texto = await r.json();
    else { r = await fetch(caminho); if (!r.ok) throw Error(`LUT indisponível: ${caminho}`); texto = await r.text(); }
    const dados = new LUTCubeLoader().setType(THREE.FloatType).parse(texto);
    this.texturaLut = dados.texture3D;
    this.lut.lut = dados.texture3D;
  }
  render(scene, camera) {
    const p = this.pos, r = p.r;
    r.setRenderTarget(p.rt); r.render(scene, camera);
    if (this.bloom) {
      this.copia.render(r, this.corBloom, p.rt);
      this.bloom.render(r, null, this.corBloom, 0, false);
      p.u.tCor.value = this.corBloom.texture;
    }
    r.setRenderTarget(this.corPos ?? null); r.render(p.cena, p.cam);
    if (this.lut) this.lut.render(r, null, this.corPos);
    p.u.tCor.value = p.rt.texture;
  }
  dispose() {
    this.bloom?.dispose(); this.corBloom?.dispose(); this.copia?.dispose();
    this.lut?.dispose(); this.corPos?.dispose(); this.texturaLut?.dispose();
  }
}
