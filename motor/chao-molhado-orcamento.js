// Orçamento próprio; contagem conforme WebGLPrograms/WebGLLights do Three.js r169 (MIT).
// O RT do Reflector pertence a OUTRO programa: não ocupa um slot dos materiais PBR.
const registros = new WeakMap();
const mapasFragmento = ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'bumpMap',
  'roughnessMap', 'metalnessMap', 'aoMap', 'lightMap'];
const dispensaveis = ['aoMap', 'lightMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'normalMap'];

export function contarLuzTexturas(scene, camera, renderer) {
  let sombras = 0, projecoes = 0, area = false;
  scene.traverseVisible(o => {
    if (!o.isLight || !o.layers.test(camera.layers)) return;
    if (renderer.shadowMap.enabled && o.castShadow && (o.isSpotLight || o.isPointLight || o.isDirectionalLight)) sombras++;
    if (o.isSpotLight && o.map) projecoes++;
    if (o.isRectAreaLight) area = true;
  });
  return sombras + projecoes + (area ? 2 : 0);
}

export function limitarMaterial(material, scene, luzTexturas, limite) {
  // Escopo desta correção: Standard, incluindo o piso PBR do hall. Não reduzir
  // camadas físicas de outros projetos por estimativa incompleta de samplers.
  if (!material?.isMeshStandardMaterial || material.isMeshPhysicalMaterial) return null;
  let total = luzTexturas + (material.envMap || scene.environment ? 1 : 0)
    + mapasFragmento.filter(k => material[k]).length;
  if (total <= limite) return null;
  const retirar = [];
  for (const k of dispensaveis) {
    if (total <= limite) break;
    if (material[k]) { retirar.push(k); total--; }
  }
  if (total > limite) throw Error(`chao_molhado: ${total} samplers após reduzir mapas PBR; limite ${limite}`);
  return retirar;
}

export function registrarOrcamentoMolhado(ctx, ref) {
  const scene = ctx.scene;
  if (!scene) return; // contratos/unitários do Reflector sem cena associada.
  let registro = registros.get(scene);
  if (!registro) {
    const anterior = scene.onBeforeRender, refs = new Set(), trocados = new Map(), clones = new Map();
    const restaurar = () => {
      for (const [obj, par] of trocados) if (obj.material === par.depois) obj.material = par.antes;
      trocados.clear();
    };
    const hook = function(renderer, cena, camera, ...args) {
      // R3 continua responsável pelo passe virtual: não alterar sua bancada.
      if (ctx.__refletindo) return anterior.call(this, renderer, cena, camera, ...args);
      restaurar();
      anterior.call(this, renderer, cena, camera, ...args);
      if (![...refs].some(r => r.visible && r.material.uniforms.molhado.value > 0)) return;
      const luzTexturas = contarLuzTexturas(scene, camera, renderer), limite = renderer.capabilities.maxTextures;
      const adaptar = material => {
        const retirar = limitarMaterial(material, scene, luzTexturas, limite);
        if (!retirar) return material;
        let clone = clones.get(material);
        if (!clone) { clone = material.clone(); clones.set(material, clone); }
        clone.copy(material);
        clone.onBeforeCompile = material.onBeforeCompile;
        clone.customProgramCacheKey = material.customProgramCacheKey;
        for (const k of retirar) clone[k] = null;
        clone.name = 'codex39-principal-r4'; clone.needsUpdate = true;
        return clone;
      };
      try {
        scene.traverse(o => {
          if (!o.material || o.isReflector) return;
          const antes = o.material, depois = Array.isArray(antes) ? antes.map(adaptar) : adaptar(antes);
          if (Array.isArray(antes) ? depois.some((m,i) => m !== antes[i]) : depois !== antes) {
            trocados.set(o, {antes, depois}); o.material = depois;
          }
        });
      } catch (e) { restaurar(); throw e; }
      // Clones permanecem na cena entre renders; os originais usados pelos ticks
      // não são mutados. Antes do próximo render são restaurados e sincronizados.
    };
    scene.onBeforeRender = hook;
    registro = {refs, liberar() {
      restaurar();
      if (scene.onBeforeRender === hook) scene.onBeforeRender = anterior;
      for (const m of clones.values()) m.dispose();
      clones.clear(); registros.delete(scene);
    }};
    registros.set(scene, registro);
  }
  registro.refs.add(ref);
  ref.addEventListener('dispose', () => {
    registro.refs.delete(ref);
    if (!registro.refs.size) registro.liberar();
  });
}
