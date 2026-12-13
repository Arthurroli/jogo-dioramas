// Adaptado de jeantimex/webgpu-water (MIT, Su).
// Aviso e licença: ../referencias/agua-repos/webgpu-water/LICENSE
import * as THREE from 'three';

// x é a altura em metros, yz são as derivadas em x/z. A superfície e o passe usam a mesma onda.
const ONDA = `
uniform float uT;
const float COMPRIMENTOS[8] = float[8](1.71, 1.37, 0.90, 2.10, 0.63, 3.20, 1.13, 2.63);
const float AMPLITUDES[8] = float[8](0.034, 0.022, 0.014, 0.010, 0.008, 0.006, 0.004, 0.003);
vec3 ondaPiscina(vec2 p) {
  vec3 onda = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float indice = float(i);
    float angulo = 0.37 + indice * 2.39996323;
    float numeroOnda = 6.28318531 / COMPRIMENTOS[i];
    vec2 k = numeroOnda * vec2(cos(angulo), sin(angulo));
    float fase = dot(k, p) - uT * 0.55 * sqrt(numeroOnda) + 0.73 * indice * indice;
    onda += AMPLITUDES[i] * vec3(sin(fase), cos(fase) * k);
  }
  return onda;
}
`;

export const VERTICE_SUPERFICIE = `
  ${ONDA}
  varying vec3 vM;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    w.y += ondaPiscina(w.xz).x;
    vM = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

export const GLSL_CAUSTICAS_REAIS = `
uniform sampler2D uMapaCausticas;
uniform vec2 uCaustMin, uCaustExtensao, uRaioPorMetro;
uniform vec2 uDeslocamentoCaustVertical;
uniform float uPisoCausticas;
float intensidadeCaustica(vec2 uv) {
  float energia = texture2D(uMapaCausticas, uv).r * 8.0;
  // Água plana tem razão 1. A curva quadrática reserva o brilho para os focos.
  float foco = clamp((energia - 1.0) / 3.0, 0.0, 1.0);
  return 1.6 * foco * foco;
}
float causticaNoFundo(vec2 xz) {
  vec2 uv = (xz - uCaustMin) / uCaustExtensao;
  vec2 borda = min(uv, 1.0 - uv);
  return intensidadeCaustica(uv) * smoothstep(0.0, 0.005, min(borda.x, borda.y));
}
float causticaReal(vec3 p) {
  return causticaNoFundo(p.xz + (p.y - uPisoCausticas) * uRaioPorMetro);
}
float causticaNaVertical(vec3 p, float nivel) {
  float prof = clamp((nivel - p.y) / max(nivel - uPisoCausticas, 0.001), 0.0, 1.0);
  // A rede percorre a face em metros. A borda do mapa se apaga fora da projeção.
  vec2 face = vec2(p.x + p.z, p.y) + uDeslocamentoCaustVertical;
  return causticaNoFundo(face) * 0.6 * mix(1.0, 0.4, prof);
}
`;

export function criarPasseCausticas(area, nivel, maximo, tempo) {
  const [x0, x1, z0, z1] = area;
  const xFim = Math.min(x1, maximo.x + 0.1), zFim = Math.min(z1, maximo.y + 0.1);
  // A margem comporta a projeção oblíqua além das bordas do fundo.
  const piso = 0.3; // face superior do BoxGeometry de seixos
  const margem = Math.max(0.2, (nivel - piso) * 1.6);
  const alvo = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false });
  const amostra = {
    uMapaCausticas: { value: alvo.texture },
    uCaustMin: { value: new THREE.Vector2(x0 - margem, z0 - margem) },
    uCaustExtensao: { value: new THREE.Vector2(x1 - x0 + 2 * margem, z1 - z0 + 2 * margem) },
    // Alinha o vidro frontal em x e centra a altura submersa na área do mapa em z.
    uDeslocamentoCaustVertical: { value: new THREE.Vector2(-z1, (z0 + z1 - piso - nivel) / 2) },
    uPisoCausticas: { value: piso },
    uRaioPorMetro: { value: new THREE.Vector2() },
  };
  const direcao = new THREE.Vector3();
  const luzAlvo = new THREE.Vector3();
  const luzPadrao = new THREE.Vector3(17, 26, 11).normalize();
  const pretoAnterior = new THREE.Color();
  const passe = new THREE.Scene();
  const cameraPasse = new THREE.Camera();
  const malha = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1, 256, 256),
    new THREE.ShaderMaterial({
      uniforms: {
        uCaustMin: amostra.uCaustMin,
        uCaustExtensao: amostra.uCaustExtensao,
        uPisoCausticas: amostra.uPisoCausticas,
        uRaioPorMetro: amostra.uRaioPorMetro,
        uT: tempo,
        uNivel: { value: nivel },
        uOrigemMin: { value: new THREE.Vector2(x0, z0) },
        uOrigemMax: { value: new THREE.Vector2(xFim, zFim) },
        uDirecaoLuz: { value: direcao },
      },
      vertexShader: `
        ${ONDA}
        uniform vec2 uOrigemMin, uOrigemMax, uCaustMin, uCaustExtensao, uRaioPorMetro;
        uniform float uNivel, uPisoCausticas;
        uniform vec3 uDirecaoLuz;
        varying vec2 vPlano, vRefratado;
        void main() {
          float profundidade = uNivel - uPisoCausticas;
          vec2 desvio = uRaioPorMetro * profundidade;
          // Estende a onda do passe para que raios oblíquos atinjam o xz do vidro.
          vec2 folga = vec2(0.4 * profundidade);
          vec2 inicio = uOrigemMin - max(desvio, vec2(0.0)) - folga;
          vec2 fim = uOrigemMax - min(desvio, vec2(0.0)) + folga;
          vec2 p = mix(inicio, fim, position.xy + 0.5);
          vec3 onda = ondaPiscina(p);
          vec3 normalAgua = normalize(vec3(-onda.y, 1.0, -onda.z));
          vec3 raio = refract(-uDirecaoLuz, normalAgua, 1.0 / 1.333);
          vPlano = p + desvio;
          vRefratado = p + raio.xz * (profundidade + onda.x) / max(-raio.y, 0.05);
          vec2 uv = (vRefratado - uCaustMin) / uCaustExtensao;
          gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vPlano, vRefratado;
        float area(vec2 dx, vec2 dy) {
          return abs(dx.x * dy.y - dx.y * dy.x);
        }
        void main() {
          float antiga = area(dFdx(vPlano), dFdy(vPlano));
          float nova = area(dFdx(vRefratado), dFdy(vRefratado));
          // Compacta a faixa 0–8 no alvo de 8 bits. Dobras se somam por blending aditivo.
          gl_FragColor = vec4(min(1.0, antiga / max(nova * 8.0, 0.000001)), 0.0, 0.0, 1.0);
        }
      `,
      side: THREE.DoubleSide,
      transparent: true,
      forceSinglePass: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  malha.frustumCulled = false;
  passe.add(malha);

  let rendererAnterior, tempoAnterior;
  return {
    amostra,
    atualizar(renderer, scene) {
      if (renderer === rendererAnterior && tempo.value === tempoAnterior) return;
      let luz;
      scene.traverseVisible((o) => {
        if (o.isDirectionalLight && o.intensity > (luz?.intensity ?? 0)) luz = o;
      });
      direcao.copy(luzPadrao);
      if (luz) {
        luz.getWorldPosition(direcao);
        luz.target.getWorldPosition(luzAlvo);
        direcao.sub(luzAlvo);
        if (direcao.y <= 0.01) direcao.copy(luzPadrao);
        else direcao.normalize();
      }
      // Snell para a água plana, usado também para consultar o mapa nos degraus.
      const eta = 1 / 1.333;
      const y = Math.sqrt(1 - eta * eta * (1 - direcao.y * direcao.y));
      amostra.uRaioPorMetro.value.set(-eta * direcao.x / y, -eta * direcao.z / y);

      const anterior = renderer.getRenderTarget();
      const face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
      const autoClear = renderer.autoClear, alpha = renderer.getClearAlpha();
      const xr = renderer.xr.enabled;
      renderer.getClearColor(pretoAnterior);
      try {
        renderer.xr.enabled = false;
        renderer.autoClear = false;
        renderer.setRenderTarget(alvo);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, false, false);
        renderer.render(passe, cameraPasse);
      } finally {
        renderer.setRenderTarget(anterior, face, mip);
        renderer.setClearColor(pretoAnterior, alpha);
        renderer.autoClear = autoClear;
        renderer.xr.enabled = xr;
      }
      rendererAnterior = renderer;
      tempoAnterior = tempo.value;
    },
  };
}
