// Origem: Three.js r169 objects/Reflector.js e exemplo webgl_mirror (MIT).
// Reflexo planar real + cobertura procedural estática e desfoque de 5 taps (arte própria).
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { faixa } from './kit-luz.js';
import { registrarOrcamentoMolhado } from './chao-molhado-orcamento.js';
export const PECAS_MOLHADAS = {
  chao_molhado(ctx, s) {
    const g = new THREE.Group();
    const molhado = faixa(s.molhado, 0, 0, 1, 'molhado');
    for (const [nome, v] of [['largura',s.largura ?? 3],['profundidade',s.profundidade ?? 10]]) {
      if (!Number.isFinite(v) || v <= 0) throw Error(`${nome}: esperado número positivo em metros`);
    }
    // Overlay: o piso seco continua sendo o ambiente existente; zero não cria espelho nem RT.
    if (molhado === 0 && !s.animavel) return {obj:g, props:{}};
    const res = Math.round(faixa(s.resolucao, 0.5, 0.125, 1, 'resolucao') * ctx.W);
    const variacao = faixa(s.variacao_rugosidade, 0, 0, 1, 'variacao_rugosidade');
    const desfoqueVertical = faixa(s.desfoque_vertical, 1, 1, 8, 'desfoque_vertical');
    const shader = {
      uniforms: {...Reflector.ReflectorShader.uniforms,
        molhado:{value:molhado}, rugosidade:{value:faixa(s.rugosidade,0.35,0,1,'rugosidade')},
        pocas:{value:faixa(s.pocas,0.7,0,1,'pocas')}, escalaPocas:{value:faixa(s.escala_pocas,1.5,0.01,100,'escala_pocas')},
        texel:{value:new THREE.Vector2(1/res,1/Math.max(1,Math.round(res*ctx.H/ctx.W)))},
        seed:{value:faixa(s.seed,39,0,65535,'seed')}, variacao:{value:variacao},
        ...(desfoqueVertical > 1 ? { desfoqueVertical: { value: desfoqueVertical } } : {})},
      vertexShader: Reflector.ReflectorShader.vertexShader.replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec2 pisoUV;')
        .replace('vUv = textureMatrix', 'pisoUV = position.xy; vUv = textureMatrix'),
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform float molhado, rugosidade, pocas, escalaPocas, seed;
        uniform vec2 texel; varying vec4 vUv; varying vec2 pisoUV;
        ${variacao > 0 ? 'uniform float variacao;' : ''}
        ${desfoqueVertical > 1 ? 'uniform float desfoqueVertical;' : ''}
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+seed)*43758.5453);}
        float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
        void main(){
          vec2 uv=vUv.xy/vUv.w;
          float n=noise(pisoUV*escalaPocas);
          float rug=rugosidade;
          ${variacao > 0 ? `
          vec2 p = pisoUV * escalaPocas;
          n = 0.76 * n + 0.24 * noise(p * 2.8 + vec2(4., 9.));
          rug = mix(rug, mix(0.62, 0.06, smoothstep(0.41, 0.65, n)), variacao);
          ` : ''}
          vec2 d=texel*(1.+rug*10.);
          ${desfoqueVertical > 1 ? 'd.y *= desfoqueVertical;' : ''}
          vec3 c=texture2D(tDiffuse,uv).rgb*0.4;
          c+=(texture2D(tDiffuse,uv+vec2(d.x,0)).rgb+texture2D(tDiffuse,uv-vec2(d.x,0)).rgb
             +texture2D(tDiffuse,uv+vec2(0,d.y)).rgb+texture2D(tDiffuse,uv-vec2(0,d.y)).rgb)*0.15;
          float mask=pocas<=0.?1.:mix(1.,smoothstep(0.38,0.63,n),pocas);
          gl_FragColor=vec4(c,molhado*mask*(1.-0.45*rug));
        }`
    };
    const ref = new Reflector(new THREE.PlaneGeometry(s.largura ?? 3, s.profundidade ?? 10), {
      textureWidth:res, textureHeight:Math.max(1,Math.round(res*ctx.H/ctx.W)), multisample:0, clipBias:0.003, shader});
    ref.rotation.x = -Math.PI/2;
    // Elevar 1 cm sobre o piso: evita z-fighting, sem mover os objetos do cenário.
    ref.position.y = s.altura ?? 0.01;
    ref.material.transparent = true; ref.material.depthWrite = false;
    ref.renderOrder = 1;
    const original = ref.onBeforeRender;
    ref.onBeforeRender = function(renderer, scene, camera, ...args) {
      // Evita recursão entre múltiplos planos; um plano requer uma renderização adicional.
      if (ctx.__refletindo || this.material.uniforms.molhado.value <= 0) return;
      ctx.__refletindo = true;
      const ocultos = [];
      scene.traverse(o => { if (o !== this && o.isReflector && o.visible) { ocultos.push(o); o.visible = false; } });
      try { original.call(this,renderer,scene,camera,...args); }
      finally { for (const o of ocultos) o.visible = true; ctx.__refletindo = false; }
    };
    // Rodada 2: isolar o passe virtual. O hall possui muitas luzes com sombra;
    // seus samplers + mapas PBR excedem o limite da GPU no reflexo. A imagem
    // refletida mantém iluminação direta/PBR, mas não recebe mapas de sombra.
    // Não basta receiveShadow=false: Three ainda declara arrays de samplers.
    const renderReflexo = ref.onBeforeRender;
    ref.onBeforeRender = function(renderer, scene, camera, ...args) {
      if (ctx.__refletindo || this.material.uniforms.molhado.value <= 0) return;
      const sombras = [], mapas = [];
      const rt = renderer.getRenderTarget();
      const xr = renderer.xr.enabled, auto = renderer.shadowMap.autoUpdate;
      const visivel = this.visible;
      scene.traverse(o => {
        if (o.isLight && o.castShadow) { sombras.push(o); o.castShadow = false; }
        if (o.isSpotLight && o.map) { mapas.push([o, o.map]); o.map = null; }
      });
      try {
        // Mesmo se Reflector retornar cedo (câmera sob o plano), nunca reutilizar
        // a textura do quadro anterior. RT limpo = reflexo sem memória temporal.
        renderer.setRenderTarget(this.getRenderTarget());
        renderer.clear(true, true, true);
        renderer.setRenderTarget(rt);
        renderReflexo.call(this, renderer, scene, camera, ...args);
      } finally {
        for (const o of sombras) o.castShadow = true;
        for (const [o, map] of mapas) o.map = map;
        renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = auto;
        renderer.setRenderTarget(rt); this.visible = visivel;
      }
    };
    // Rodada 3: materiais PBR exclusivos do passe virtual, com or?amento de
    // tr?s mapas (cor/emiss?o/recorte). N?o compilar PBR completo de superf?cies
    // que s? entram no frustum refletido. Piso-overlay usa apenas tDiffuse.
    // Clones isolados tamb?m impedem o programa virtual de reutilizar o estado
    // de uniforms/programas do material da imagem principal.
    const materiaisReflexo = new Map();
    const passeVirtual = ref.onBeforeRender;
    ref.onBeforeRender = function(renderer, scene, camera, ...args) {
      if (ctx.__refletindo || this.material.uniforms.molhado.value <= 0) return;
      const trocados = [], ambiente = scene.environment;
      const simplificar = material => {
        if (!material?.isMeshStandardMaterial) return material;
        let clone = materiaisReflexo.get(material);
        if (!clone) { clone = material.clone(); materiaisReflexo.set(material, clone); }
        clone.copy(material);
        for (const chave of Object.keys(clone)) {
          if (clone[chave]?.isTexture && !['map', 'emissiveMap', 'alphaMap'].includes(chave)) clone[chave] = null;
        }
        // Sem IBL/transmiss?o/clearcoat no reflexo: textura adicional n?o entra
        // implicitamente por MeshPhysicalMaterial ou pelo ambiente da cena.
        if (clone.isMeshPhysicalMaterial) {
          clone.transmission = 0; clone.clearcoat = 0; clone.sheen = 0;
          clone.iridescence = 0; clone.anisotropy = 0;
        }
        clone.name = 'codex39-reflexo-r3'; clone.needsUpdate = true;
        return clone;
      };
      try {
        scene.environment = null;
        scene.traverse(o => {
          if (!o.material || o.isReflector) return;
          const anterior = o.material;
          trocados.push([o, anterior]);
          o.material = Array.isArray(anterior) ? anterior.map(simplificar) : simplificar(anterior);
        });
        renderer.state.buffers.depth.setMask(true);
        passeVirtual.call(this, renderer, scene, camera, ...args);
      } finally {
        for (const [o, material] of trocados) o.material = material;
        scene.environment = ambiente;
      }
    };
    ref.addEventListener('dispose', () => {
      for (const material of materiaisReflexo.values()) material.dispose();
      materiaisReflexo.clear();
    });
    // Reflector.dispose n?o emite evento no r169; manter seu contrato e liberar
    // os clones criados aqui sem dispor mapas compartilhados dos originais.
    const liberarReflexo = ref.dispose;
    ref.dispose = function() { this.dispatchEvent({type:'dispose'}); liberarReflexo.call(this); };
    // R4: limitar somente PBR que excede a GPU na imagem principal do hall.
    registrarOrcamentoMolhado(ctx, ref);
    g.add(ref);
    return {obj:g, props:{molhado:v=>{ref.material.uniforms.molhado.value=THREE.MathUtils.clamp(v,0,1); ref.visible=v>0;}},
      dispose:()=>{ref.dispose();ref.geometry.dispose();}};
  }
};
