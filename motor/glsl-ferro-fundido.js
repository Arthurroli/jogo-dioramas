// Ferro fundido em molde de areia, portado de gokayfem/glsl-studies,
// metals/lib/05_sand_cast_iron_stipple_and_parting_line.glsl (parte A: pele de fundição).
// MIT License, Copyright (c) 2026 Gökay Aydoğan. Hash de Dave Hoskins (MIT).
// Adaptação: o shader original faz raymarch de uma peça só; aqui a pele vira cor, rugosidade,
// metalicidade e relevo de qualquer MeshStandardMaterial, pela posição no mundo.
// Opções: escala (1 = grão do original em metros), ferrugem (0–1, oxidação marrom nas frestas e embaixo),
// relevo (força do granulado na normal).
const GLSL_COMUM = `
varying vec3 ffPos;
uniform float ffEscala, ffFerrugem, ffRelevo;
float ffHash13(vec3 p3){ p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec3 ffHash33(vec3 p3){ p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
float ffNoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ffHash13(i), ffHash13(i + vec3(1,0,0)), f.x), mix(ffHash13(i + vec3(0,1,0)), ffHash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(ffHash13(i + vec3(0,0,1)), ffHash13(i + vec3(1,0,1)), f.x), mix(ffHash13(i + vec3(0,1,1)), ffHash13(i + vec3(1,1,1)), f.x), f.y), f.z); }
float ffFbm(vec3 p){ float s = 0.0, a = 0.5; for (int k = 0; k < 4; k++){ s += a * ffNoise(p); p *= 2.03; a *= 0.5; } return s; }
float ffVor(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 8.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec3 g = vec3(x, y, z); vec3 o = ffHash33(i + g); vec3 r = g + o - f; d = min(d, dot(r, r)); }
  return sqrt(d); }
float ffAltura(vec3 p){ return ffVor(p * 145.0) * 0.45 + ffNoise(p * 235.0) * 0.55; }
`;

export function aplicarFerroFundido(material, { escala = 1, ferrugem = 0, relevo = 1 } = {}) {
  material.customProgramCacheKey = () => 'ferro-fundido';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.ffEscala = { value: escala };
    shader.uniforms.ffFerrugem = { value: ferrugem };
    shader.uniforms.ffRelevo = { value: relevo };
    shader.vertexShader = 'varying vec3 ffPos;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nffPos = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = GLSL_COMUM + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 ffP = ffPos * ffEscala;
        float ffPit = smoothstep(0.14, 0.58, ffVor(ffP * 68.0));
        float ffPeb = smoothstep(0.16, 0.64, ffVor(ffP * 155.0));
        float ffMicro = ffFbm(ffP * 82.0);
        vec3 ffCor = mix(vec3(0.048, 0.051, 0.055), vec3(0.128, 0.133, 0.140), clamp(ffPit * 0.6 + ffPeb * 0.4, 0.0, 1.0));
        ffCor = mix(ffCor, vec3(0.095, 0.082, 0.072), (1.0 - ffPit) * 0.15 * 0.2);
        float ffOx = ffFerrugem * smoothstep(0.35, 0.75, ffFbm(ffP * 9.0) + (1.0 - ffPit) * 0.25);
        ffCor = mix(ffCor, vec3(0.20, 0.085, 0.035), ffOx);
        diffuseColor.rgb = ffCor;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(0.84, 0.68, ffPit * 0.55 + ffPeb * 0.45), 0.95, ffOx);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(mix(0.38, 0.58, ffPit * 0.6 + ffMicro * 0.4), 0.05, ffOx);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float e = 0.0014; float h0 = ffAltura(ffP);
          vec3 gw = vec3(ffAltura(ffP + vec3(e,0,0)) - h0, ffAltura(ffP + vec3(0,e,0)) - h0, ffAltura(ffP + vec3(0,0,e)) - h0) / e;
          vec3 gv = (viewMatrix * vec4(gw, 0.0)).xyz; gv -= normal * dot(gv, normal);
          normal = normalize(normal - gv * 0.00135 * ffRelevo); }`);
  };
  return material;
}
