// Projeção de imagem (Claude, 29/11): "camera projection". A imagem de referência é projetada, a partir de uma câmera
// (o projetor), sobre massas 3D simples. No quadro igual ao projetor a imagem sai idêntica; ao mover a câmera um pouco,
// perto e longe se deslocam de forma diferente (paralaxe). Limite: câmera anda pouco (1–2 m), senão aparecem áreas
// que a imagem não mostra (esticadas). Peça genérica: proj_cena.
//   imagem: "img:<caminho a partir de experimental/studio3d>"
//   projetor: { pos, olhar, fov (vertical, graus), aspecto (largura/altura da imagem) }
//   formas: [{ forma: "plano"|"caixa"|"cone"|"cupula", tam, pos, rotX, rotY, rotZ, ... }]
//   brilho (1), sombra_borda: cor fora da imagem
import * as THREE from 'three';
import { imagem } from './recursos.js';

const rad = THREE.MathUtils.degToRad;

function materialProjecao(tex, matProj, brilho, lado) {
  return new THREE.ShaderMaterial({
    uniforms: { mapa: { value: tex }, proj: { value: matProj }, brilho: { value: brilho } },
    vertexShader: `varying vec3 vMundo;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vMundo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D mapa; uniform mat4 proj; uniform float brilho; varying vec3 vMundo;
      void main() {
        vec4 p = proj * vec4(vMundo, 1.0);
        if (p.w <= 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
        vec2 uv = p.xy / p.w * 0.5 + 0.5;
        uv = clamp(uv, vec2(0.001), vec2(0.999));
        gl_FragColor = vec4(texture2D(mapa, uv).rgb * brilho, 1.0);
        #include <colorspace_fragment>
      }`,
    side: lado, toneMapped: false, fog: false,
  });
}

function geometria(f) {
  const t = f.tam ?? [1, 1, 1];
  switch (f.forma) {
    case 'caixa': return new THREE.BoxGeometry(t[0], t[1], t[2]);
    case 'cone': return new THREE.ConeGeometry(t[0], t[1], f.lados ?? 4);
    case 'cupula': return new THREE.SphereGeometry(t[0], 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.75);
    default: return new THREE.PlaneGeometry(t[0], t[1]);
  }
}

export const PECAS_PROJECAO = {
  proj_cena(ctx, s) {
    const img = imagem(String(s.imagem).replace(/^img:/, ''));
    const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.needsUpdate = true;
    const pj = s.projetor;
    const cam = new THREE.PerspectiveCamera(pj.fov ?? 70, pj.aspecto ?? img.width / img.height, 0.05, 500);
    cam.position.set(...pj.pos); cam.lookAt(new THREE.Vector3(...pj.olhar)); cam.updateMatrixWorld(true);
    const matProj = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const g = new THREE.Group();
    for (const f of s.formas ?? []) {
      const lado = f.forma === 'cupula' ? THREE.BackSide : (f.forma === 'plano' ? THREE.DoubleSide : THREE.FrontSide);
      const m = new THREE.Mesh(geometria(f), materialProjecao(tex, matProj, s.brilho ?? 1, lado));
      if (f.pos) m.position.set(...f.pos);
      m.rotation.set(rad(f.rotX ?? 0), rad(f.rotY ?? 0), rad(f.rotZ ?? 0));
      if (f.forma === 'cupula') m.renderOrder = -10;
      g.add(m);
    }
    return { obj: g, props: {} };
  },
};
