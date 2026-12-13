// Adaptado de GarrettGunnell/Water (MIT, Garrett Gunnell).
// Aviso e licença: ../referencias/agua-repos/acerola/LICENSE
import * as THREE from 'three';

const NUCLEO = 512;
const BORDA = 64;
const SEGMENTOS = NUCLEO + 2 * BORDA;

const ONDAS = `
uniform float ondaAltura, ondaFrequencia, ondaPico, ondaMedia, ondaSeed;
varying vec3 vAguaPlana;

// Altura e derivada espacial. A jacobiana propaga a derivada pelo domínio deformado.
vec3 ondasAcerola(vec2 origem, float t, float dist, float passo, int octavas) {
  float detalhe = 1.0 - smoothstep(300.0, 1500.0, dist);
  float limite = mix(min(3.0, float(octavas)), float(octavas), detalhe);
  float freq = ondaFrequencia;
  float amp = 0.28;
  float altura = 0.0;
  vec2 grad = vec2(0.0);
  vec2 p = origem;
  mat2 jac = mat2(1.0);
  for (int i = 0; i < 24; ++i) {
    float peso = clamp(limite - float(i), 0.0, 1.0);
    // freq está em rad/m; filtra suavemente antes de chegar ao limite de Nyquist.
    peso *= 1.0 - smoothstep(1.6, 3.0, freq * passo);
    if (peso <= 0.0) break;
    float ang = ondaSeed + float(i) * 2.39996323;
    vec2 dir = vec2(cos(ang), sin(ang));
    float fase = dot(dir, p) * freq + t * sqrt(9.81 * freq);
    float seno = sin(fase);
    float inclinacao = ondaPico * cos(fase);
    float crista = exp(ondaPico * (seno - 1.0));
    float dCrista = crista * inclinacao;
    float a = amp * peso;
    altura += a * (crista - ondaMedia);
    grad += a * dCrista * freq * (transpose(jac) * dir);
    float arrasto = 0.55 * a;
    p -= dir * (arrasto * dCrista / freq);
    float d2Crista = crista * (inclinacao * inclinacao - ondaPico * seno);
    jac = (mat2(1.0) - arrasto * d2Crista * outerProduct(dir, dir)) * jac;
    freq *= 1.16;
    amp *= 0.72;
  }
  return vec3(altura * mix(0.5, 1.0, detalhe), grad);
}
`;

export function gradeAcerola(tamanho, altura) {
  // Um plano indexado com (640 + 1)² vértices. As bordas chegam ao limite fixo do mar.
  const geo = new THREE.PlaneGeometry(2, 2, SEGMENTOS, SEGMENTOS);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(tamanho / Math.SQRT2, Math.abs(altura)));
  return geo;
}

export function ativarOndasAcerola(water, s, tamanho, altura) {
  const material = water.material;
  const alturaVertice = Math.max(0, s.ondas_altura_vertice ?? Math.min(altura, 0.35));
  water.geometry.boundingSphere.radius = Math.hypot(tamanho / Math.SQRT2, alturaVertice);
  const raio = Math.min(512, tamanho * 0.35);
  const celula = raio * 2 / NUCLEO;
  const centro = new THREE.Vector2();
  const olho = new THREE.Vector3();
  const pico = THREE.MathUtils.clamp(s.ondas_pico ?? 1, 0, 3);
  const [nv, nf] = Array.isArray(s.ondas_octavas)
    ? s.ondas_octavas
    : [s.ondas_octavas, s.ondas_octavas];
  const octavas = (n, padrao) => Math.round(THREE.MathUtils.clamp(n ?? padrao, 1, 24));
  // Média da exponencial ao longo de um ciclo, para manter o nível médio do espelho.
  let media = 1, termo = 1;
  for (let i = 1; i <= 8; i++) {
    termo *= (pico * 0.5 / i) ** 2;
    media += termo;
  }
  Object.assign(material.uniforms, {
    ondaCentro: { value: centro },
    ondaRaio: { value: raio },
    ondaMar: { value: tamanho / 2 },
    ondaCelula: { value: celula },
    ondaAltura: { value: altura },
    ondaAlturaVertice: { value: alturaVertice },
    ondaFrequencia: { value: 2 * Math.PI / Math.max(0.01, s.ondas_comprimento ?? 40) },
    ondaPico: { value: pico },
    ondaPesoMapa: { value: THREE.MathUtils.clamp(s.ondas_mapa ?? 0.35, 0, 1) },
    ondaMedia: { value: media * Math.exp(-pico) },
    ondaSeed: { value: (s.ondas_seed ?? s.seed ?? 5) % (2 * Math.PI) },
    ondaNV: { value: octavas(nv, 12) },
    ondaNF: { value: octavas(nf, 24) },
  });

  material.vertexShader = ONDAS + `
    uniform vec2 ondaCentro;
    uniform float ondaRaio, ondaMar, ondaCelula, ondaAlturaVertice;
    uniform int ondaNV;
    vec2 eixoAgua(float u, float centro) {
      const float borda = ${(NUCLEO / SEGMENTOS).toFixed(3)};
      float lado = sign(u);
      float q = max(0.0, (abs(u) - borda) / (1.0 - borda));
      float margem = ondaMar - lado * centro - ondaRaio;
      float linear = min(margem, ${BORDA}.0 * ondaCelula);
      float coord = centro + lado * (ondaRaio * min(1.0, abs(u) / borda) +
        q * mix(linear, margem, q));
      // Limite superior do passo local, inclusive nas células largas da margem.
      float qProximo = min(1.0, q + 1.0 / ${BORDA}.0);
      float passoBorda = (linear + 2.0 * qProximo * (margem - linear)) / ${BORDA}.0;
      float passo = abs(u) < borda ? ondaCelula : max(ondaCelula, passoBorda);
      return vec2(coord, passo);
    }
  ` + material.vertexShader.replace(/mirrorCoord = modelMatrix[\s\S]*?vec4 mvPosition =[^;]+;/, `
    vec2 eixoX = eixoAgua(position.x, ondaCentro.x);
    vec2 eixoY = eixoAgua(position.y, ondaCentro.y);
    vec2 grade = vec2(eixoX.x, eixoY.x);
    vec4 plano = modelMatrix * vec4(grade, 0.0, 1.0);
    vAguaPlana = plano.xyz;
    float dist = length(cameraPosition - plano.xyz);
    float altura = ondasAcerola(plano.xz, time, dist, max(eixoX.y, eixoY.y), ondaNV).x;
    // A soma das amplitudes (0.28, razão 0.72) é limitada a 1.0 e a crista a 1.0.
    float cristaMaxima = 1.0 - ondaMedia;
    worldPosition = plano + vec4(0.0, (altura - cristaMaxima) * ondaAlturaVertice, 0.0, 0.0);
    mirrorCoord = textureMatrix * worldPosition;
    vec4 mvPosition = viewMatrix * worldPosition;`);

  material.fragmentShader = ONDAS + 'uniform int ondaNF;\nuniform float ondaPesoMapa;\n' + material.fragmentShader
    .replace(/vec4 noise = getNoise[^;]+;\s*vec3 surfaceNormal =[^;]+;/, `
      vec2 dx = dFdx(vAguaPlana.xz), dy = dFdy(vAguaPlana.xz);
      float pixel = max(length(dx), length(dy));
      float dist = length(cameraPosition - vAguaPlana);
      vec2 grad = ondasAcerola(vAguaPlana.xz, time, dist, pixel, ondaNF).yz * ondaAltura;
      vec3 normalWater = getNoise(worldPosition.xz * size).xzy * vec3(1.5, 1.0, 1.5);
      // O gradiente Acerola define a forma; o mapa original acrescenta detalhe com peso fixo.
      vec2 inclinacao = ondaPesoMapa * normalWater.xz / max(normalWater.y, 0.0001) - grad;
      vec3 normalComposta = vec3(inclinacao.x, 1.0, inclinacao.y);
      vec3 surfaceNormal = normalComposta / max(length(normalComposta), 0.0001);`)
    .replace('1.0 / distance', '1.0 / max(distance, 0.0001)')
    .replace('mirrorCoord.xy / mirrorCoord.w', 'mirrorCoord.xy / max(mirrorCoord.w, 0.0001)')
    .replace('max( dot( eyeDirection, surfaceNormal ), 0.0 )', 'clamp( dot( eyeDirection, surfaceNormal ), 0.0, 1.0 )')
    .replace('vec3 eyeDirection = normalize( worldToEye );', 'vec3 eyeDirection = worldToEye / max(length(worldToEye), 0.0001);');

  const refletir = water.onBeforeRender;
  water.onBeforeRender = function (renderer, cena, camera, ...args) {
    const limite = tamanho / 2 - raio - celula;
    olho.setFromMatrixPosition(camera.matrixWorld);
    water.worldToLocal(olho);
    const alinhar = (v) => THREE.MathUtils.clamp(Math.round(v / celula), -Math.floor(limite / celula), Math.floor(limite / celula)) * celula;
    centro.set(alinhar(olho.x), alinhar(olho.y));
    refletir.call(this, renderer, cena, camera, ...args);
    material.uniformsNeedUpdate = true;
  };
}
