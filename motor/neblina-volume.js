// Neblina volumétrica (Claude, 03/12/2026): luz de holofote (SpotLight com userData.volume) espalhando na névoa.
// Substitui o fog_fragment de todo material com fog: neblina exp² com reforço junto ao chão + luz espalhada,
// marchando do olho até o pixel (a profundidade do próprio pixel faz a oclusão: feixe atrás do morro não aparece).
// Densidade com ruído 3D que corre com o vento. Ligar na cena: "neblina": {"volume": {...}}. Sem o campo, nada muda.
import * as THREE from 'three';

const MAX = 4;
export const NV = {
  nvT: { value: 0 }, nvDens: { value: 0.04 }, nvRuido: { value: 0.7 }, nvTopo: { value: 5 }, nvMax: { value: 300 },
  nvSigma: { value: 0.02 }, nvG: { value: 0.72 }, nvForca: { value: 1 }, nvN: { value: 0 }, nvPassos: { value: 40 },
  nvVento: { value: new THREE.Vector3(0.6, 0.02, 0.15) }, nvEscala: { value: new THREE.Vector3(0.05, 0.16, 0.05) },
  nvReforco: { value: 2 }, nvTopoNeb: { value: 6 },
  nvLP: { value: Array.from({ length: MAX }, () => new THREE.Vector3()) },
  nvLD: { value: Array.from({ length: MAX }, () => new THREE.Vector3(0, 0, -1)) },
  nvLC: { value: Array.from({ length: MAX }, () => new THREE.Vector3()) },
  nvLA: { value: Array.from({ length: MAX }, () => new THREE.Vector2(0.9, 0.95)) },
};

export const NV_GLSL = /* glsl */`
uniform float nvT, nvDens, nvRuido, nvTopo, nvMax, nvSigma, nvG, nvForca, nvReforco, nvTopoNeb;
uniform int nvN, nvPassos;
uniform vec3 nvVento, nvEscala;
uniform vec3 nvLP[${MAX}], nvLD[${MAX}], nvLC[${MAX}];
uniform vec2 nvLA[${MAX}];
float nvHash(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float nvNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(nvHash(i), nvHash(i+vec3(1,0,0)), f.x), mix(nvHash(i+vec3(0,1,0)), nvHash(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(nvHash(i+vec3(0,0,1)), nvHash(i+vec3(1,0,1)), f.x), mix(nvHash(i+vec3(0,1,1)), nvHash(i+vec3(1,1,1)), f.x), f.y), f.z); }
float nvFbm(vec3 p){ return nvNoise(p)*0.55 + nvNoise(p*2.03 + 7.1)*0.3 + nvNoise(p*4.1 + 3.3)*0.15; }
float nvDensidade(vec3 p){
  float h = exp(-max(p.y, -2.0) / nvTopo);
  float n = nvFbm(p*nvEscala + nvVento*nvT);
  return nvDens * h * mix(1.0, smoothstep(0.28, 0.8, n) * 2.2, nvRuido);
}
vec3 nvEspalhar(vec3 ro, vec3 rd, float L, vec2 frag){
  vec3 soma = vec3(0.0);
  if (nvN == 0 || nvForca <= 0.0) return soma;
  float Lm = min(L, nvMax), passo = Lm / float(nvPassos), tr = 1.0;
  vec3 jq = fract(vec3(frag.xyx + nvT*61.7) * 0.1031); jq += dot(jq, jq.yzx + 33.33); float j = fract((jq.x + jq.y) * jq.z);
  for (int k = 0; k < 96; k++) {
    if (k >= nvPassos) break;
    vec3 p = ro + rd * ((float(k) + j) * passo);
    vec3 luz = vec3(0.0);
    for (int i = 0; i < ${MAX}; i++) {
      if (i >= nvN) break;
      vec3 v = p - nvLP[i]; float dd = length(v); vec3 vn = v / max(dd, 1e-3);
      float cone = smoothstep(nvLA[i].x, nvLA[i].y, dot(vn, nvLD[i]));
      if (cone <= 0.0) continue;
      float mu = dot(vn, -rd), g = nvG;
      float ph = (1.0 - g*g) / (12.566 * pow(max(1.0 + g*g - 2.0*g*mu, 1e-4), 1.5));
      luz += nvLC[i] * cone * ph * exp(-dd * nvSigma) / (dd*dd + 6.0); // núcleo limitado: o halo fica com o glare
    }
    if (dot(luz, luz) > 0.0) { float d = nvDensidade(p); soma += luz * d * tr * passo; tr *= exp(-d * passo * 0.5); }
  }
  return soma * nvForca;
}
`;

const VERT_DECL = 'varying vec3 nvWPos;\n';
const VERT_CODE = `
  vec4 nvW = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    nvW = instanceMatrix * nvW;
  #endif
  nvWPos = (modelMatrix * nvW).xyz;`;
const FRAG_CODE = `
#ifdef USE_FOG
  { vec3 nvV = nvWPos - cameraPosition; float nvL = length(nvV); vec3 nvRd = nvV / max(nvL, 1e-4);
    float junto = 1.0 - smoothstep(0.0, nvTopoNeb, nvWPos.y);
    float od = fogDensity * (1.0 + nvReforco * junto) * vFogDepth;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - exp(-od*od));
    gl_FragColor.rgb += nvEspalhar(cameraPosition, nvRd, nvL, gl_FragCoord.xy); }
#endif`;

/** Injeta o trecho em um material comum (MeshStandard/Basic/Lambert...). Usado também pelas peças que criam material depois. */
export function patchVolume(m) {
  if (!m || !m.fog || m.isShaderMaterial || m.userData.nvFeito || m.blending === THREE.AdditiveBlending) return;
  m.userData.nvFeito = true;
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey();
  m.customProgramCacheKey = () => chave + '|nv';
  m.onBeforeCompile = function (shader, r) {
    antes?.call(this, shader, r);
    Object.assign(shader.uniforms, NV);
    shader.vertexShader = VERT_DECL + shader.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>' + VERT_CODE);
    shader.fragmentShader = VERT_DECL + NV_GLSL + shader.fragmentShader.replace('#include <fog_fragment>', FRAG_CODE);
  };
  m.needsUpdate = true;
}

export function aplicarNeblinaVolume(ctx, s) {
  const set = (k, v) => { if (v !== undefined) NV[k].value = v; };
  set('nvDens', s.densidade); set('nvRuido', s.ruido); set('nvTopo', s.topo); set('nvMax', s.alcance); set('nvSigma', s.absorcao);
  set('nvG', s.anisotropia); set('nvForca', s.forca); set('nvPassos', s.passos); set('nvReforco', s.reforco_chao); set('nvTopoNeb', s.topo_chao);
  if (s.vento) NV.nvVento.value.set(...s.vento);
  if (s.escala) NV.nvEscala.value.set(...s.escala);
  ctx.scene.traverse((o) => { for (const m of [o.material].flat()) patchVolume(m); });
  const spots = []; ctx.scene.traverse((o) => { if (o.isSpotLight && o.userData.volume) spots.push(o); });
  const a = new THREE.Vector3(), c = new THREE.Color();
  return {
    obj: new THREE.Object3D(), props: { forca: (v) => (NV.nvForca.value = (s.forca ?? 1) * v) },
    tickCamera: (t) => {
      NV.nvT.value = t;
      let n = 0;
      for (const L of spots) {
        if (n >= MAX || L.intensity <= 0) continue;
        L.updateWorldMatrix(true, false); L.target.updateWorldMatrix(true, false);
        L.getWorldPosition(NV.nvLP.value[n]); L.target.getWorldPosition(a);
        NV.nvLD.value[n].copy(a).sub(NV.nvLP.value[n]).normalize();
        c.copy(L.color).multiplyScalar(L.intensity * (L.userData.volume_mult ?? 1));
        NV.nvLC.value[n].set(c.r, c.g, c.b);
        NV.nvLA.value[n].set(Math.cos(L.angle), Math.cos(L.angle * (1 - L.penumbra * 0.8)));
        n++;
      }
      NV.nvN.value = n;
    },
  };
}
