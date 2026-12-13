import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './util.js';

const vetor = (x, y, z) => new THREE.Vector3(x, y, z);
const metal = (color, extra = {}) => new THREE.MeshStandardMaterial({
  color, roughness: 0.88, metalness: 0.2, ...extra,
});

function malha(pai, geometria, material, x = 0, y = 0, z = 0) {
  const obj = new THREE.Mesh(geometria, material);
  obj.position.set(x, y, z);
  obj.castShadow = obj.receiveShadow = true;
  pai.add(obj);
  return obj;
}

function caixa(pai, mat, x, y, z, w, h, d, raio = 0.025) {
  return malha(pai, new RoundedBoxGeometry(w, h, d, 1, raio), mat, x, y, z);
}

function junta(pai, mat, x, y, z, r, largura) {
  const eixo = malha(pai, new THREE.CylinderGeometry(r, r, largura, 12), mat, x, y, z);
  eixo.rotation.z = Math.PI / 2;
  return eixo;
}

function haste(pai, mat, a, b, r) {
  const direcao = b.clone().sub(a);
  const meio = a.clone().lerp(b, 0.5);
  const obj = malha(pai, new THREE.CylinderGeometry(r, r, direcao.length(), 8), mat, ...meio);
  obj.quaternion.setFromUnitVectors(vetor(0, 1, 0), direcao.normalize());
}

function textura(tamanho, pintar) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = tamanho;
  pintar(canvas.getContext('2d'), tamanho);
  const mapa = new THREE.CanvasTexture(canvas);
  mapa.colorSpace = THREE.SRGBColorSpace;
  return mapa;
}

function tinta(seed) {
  const r = rng(seed);
  return textura(128, (c, n) => {
    c.fillStyle = '#f5f5ef';
    c.fillRect(0, 0, n, n);
    for (let i = 0; i < 650; i++) {
      c.fillStyle = i % 4 === 0 ? '#5b4536' : '#69705c';
      c.globalAlpha = 0.09 + r() * 0.27;
      const x = r() * n;
      const y = r() * n;
      c.fillRect(x, y, 0.4 + r() * 3, 0.6 + r() * 7);
    }
    c.globalAlpha = 1;
    const borda = c.createLinearGradient(0, 0, 0, n);
    borda.addColorStop(0, '#37342e85');
    borda.addColorStop(0.17, '#37342e00');
    borda.addColorStop(0.77, '#37342e00');
    borda.addColorStop(1, '#5747389c');
    c.fillStyle = borda;
    c.fillRect(0, 0, n, n);
  });
}

function folha() {
  return textura(64, (c) => {
    const degradê = c.createLinearGradient(13, 47, 47, 17);
    degradê.addColorStop(0, '#9e9e9e');
    degradê.addColorStop(1, '#ffffff');
    c.fillStyle = degradê;
    c.beginPath();
    c.moveTo(32, 59);
    c.bezierCurveTo(24, 47, 10, 58, 4, 29);
    c.quadraticCurveTo(14, 34, 19, 29);
    c.quadraticCurveTo(15, 20, 24, 16);
    c.quadraticCurveTo(30, 10, 33, 3);
    c.quadraticCurveTo(43, 14, 45, 28);
    c.quadraticCurveTo(51, 33, 60, 23);
    c.bezierCurveTo(56, 47, 46, 50, 32, 59);
    c.fill();
    c.strokeStyle = '#a7a7a7';
    c.lineWidth = 1.5;
    c.beginPath();
    for (const [x, y] of [[33, 12], [12, 34], [52, 31], [23, 23]]) {
      c.moveTo(32, 53);
      c.quadraticCurveTo(34, 36, x, y);
    }
    c.stroke();
  });
}

function hera(torso, cabeca, mat, r) {
  const folhasPorRamo = 25;
  const curvas = [];
  // Ramos agarrados à tampa, com quedas mais longas atrás e no ombro esquerdo.
  for (let i = 0; i < 32; i++) {
    const x = (r() - 0.5) * 1.12;
    const z = (r() - 0.5) * 0.61;
    const frente = i % 5 === 0;
    const lateral = i % 5 === 1;
    const lado = lateral && i % 2 === 0 ? 1 : -1;
    const bordaX = lateral ? lado * (0.66 + r() * 0.34) : x;
    const bordaZ = frente ? 0.42 : lateral ? z : -0.43;
    const comprimento = 0.28 + r() * (frente ? 0.49 : 0.91);
    curvas.push(new THREE.CatmullRomCurve3([
      vetor(x, 0.60 + r() * 0.045, z),
      vetor((x + bordaX) / 2, 0.60, (z + bordaZ) / 2),
      vetor(bordaX, 0.48, bordaZ),
      vetor(bordaX + (r() - 0.5) * 0.17, 0.53 - comprimento * 0.59, bordaZ * 1.08),
      vetor(bordaX + (r() - 0.5) * 0.19, 0.52 - comprimento, bordaZ * 1.14),
    ]));
  }
  const mapa = folha();
  const material = metal('#ffffff', { map: mapa, alphaTest: 0.48, side: THREE.DoubleSide, metalness: 0 });
  const cores = ['#2f4a26', '#4d6b34', '#6f8a45', '#829449'].map((cor) => new THREE.Color(cor));
  const pose = new THREE.Object3D();
  const normal = vetor(0, 0, 1);
  const cor = new THREE.Color();
  function distribuir(pai, ramos) {
    const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, ramos.length * folhasPorRamo);
    inst.castShadow = inst.receiveShadow = true;
    let indice = 0;
    for (const curva of ramos) {
      malha(pai, new THREE.TubeGeometry(curva, 13, 0.007, 4, false), mat);
      for (let i = 0; i < folhasPorRamo; i++) {
        const u = (i + r()) / folhasPorRamo;
        pose.position.copy(curva.getPointAt(u));
        pose.position.x += (i % 2 === 0 ? 1 : -1) * (0.014 + r() * 0.07);
        pose.position.z += (r() - 0.5) * 0.11;
        const face = vetor(r() - 0.5, u < 0.48 ? 0.65 : r() - 0.3, r() - 0.5).normalize();
        pose.quaternion.setFromUnitVectors(normal, face);
        pose.rotateZ(r() * Math.PI * 2);
        const tamanho = 0.054 + r() * 0.069;
        pose.scale.set(tamanho, tamanho * 1.12, 1);
        pose.updateMatrix();
        inst.setMatrixAt(indice, pose.matrix);
        cor.copy(cores[Math.floor(r() * (u < 0.48 ? 4 : 3))]).multiplyScalar(0.82 + r() * 0.24);
        inst.setColorAt(indice++, cor);
      }
    }
    inst.computeBoundingSphere();
    pai.add(inst);
  }
  distribuir(torso, curvas);

  const ramosCabeca = [];
  for (let i = 0; i < 8; i++) {
    const x = -0.29 + r() * 0.43;
    ramosCabeca.push(new THREE.CatmullRomCurve3([
      vetor(x, 0.45, -0.24), vetor(x - 0.04, 0.46, 0.03),
      vetor(x - 0.1, 0.42, 0.16), vetor(x - 0.10, 0.22 + r() * 0.12, i % 2 ? 0.24 : -0.24),
    ]));
  }
  distribuir(cabeca, ramosCabeca);
}

export const PECAS_ROBO = {
  rb_robo(ctx, s) {
    const obj = new THREE.Group();
    obj.position.set(...(s.pos ?? [0, 0, 0]));
    obj.rotation.set(
      THREE.MathUtils.degToRad(s.rotX ?? 0),
      THREE.MathUtils.degToRad(s.rotY ?? s.giro ?? 0),
      THREE.MathUtils.degToRad(s.rotZ ?? 0),
    );
    obj.scale.setScalar(s.escala ?? 1);
    const seed = s.seed ?? 52;
    const r = rng(seed);
    const map = tinta(seed);
    const claro = metal(s.cor_claro ?? '#b8bcb4', { map }); // cor_claro/cor_cinza: opcionais (Claude, 04/12, Terminal na mata)
    const cinza = metal(s.cor_cinza ?? '#8a8f86', { map });
    const escuro = metal('#343934');
    const ferrugem = metal('#704831', { map });
    const aco = metal('#6d756f', { metalness: 0.3 });

    caixa(obj, escuro, 0, 0.54, -0.15, 1.02, 0.40, 0.63, 0.09);
    const torso = new THREE.Group();
    torso.position.set(0, 1.15, -0.25);
    torso.rotation.set(-0.25, 0.04, -0.09);
    obj.add(torso);
    caixa(torso, escuro, 0, 0, 0, 1.20, 1.15, 0.71, 0.13);
    caixa(torso, cinza, 0, 0.03, -0.31, 1.09, 0.98, 0.22, 0.08);
    caixa(torso, claro, 0, 0.14, 0.28, 1.08, 0.71, 0.27, 0.075);
    caixa(torso, cinza, -0.20, 0.51, 0.04, 0.75, 0.12, 0.64, 0.045);
    caixa(torso, cinza, 0, -0.37, 0.30, 0.83, 0.23, 0.16, 0.04);
    for (let i = 0; i < 6; i++) {
      const x = -0.39 + i * 0.065;
      caixa(torso, escuro, x, 0.21, 0.42, 0.030, 0.22, 0.019, 0.006).rotation.z = -0.16;
    }
    for (const x of [-0.46, 0.46]) {
      for (const y of [-0.12, 0.38]) {
        const rebite = malha(torso, new THREE.CylinderGeometry(0.028, 0.028, 0.021, 6), ferrugem, x, y, 0.42);
        rebite.rotation.x = Math.PI / 2;
      }
    }

    const cabeca = new THREE.Group();
    cabeca.position.set(0.08, 0.57, 0.08);
    cabeca.rotation.set(0.49, -0.12, -0.20);
    torso.add(cabeca);
    junta(cabeca, ferrugem, 0, 0.08, 0, 0.14, 0.40);
    caixa(cabeca, escuro, 0, 0.24, 0.02, 0.61, 0.36, 0.43, 0.055);
    caixa(cabeca, claro, 0, 0.38, 0.02, 0.62, 0.13, 0.46, 0.045);
    caixa(cabeca, cinza, 0, 0.13, 0.10, 0.53, 0.10, 0.34, 0.025);
    junta(cabeca, ferrugem, -0.30, 0.25, 0, 0.105, 0.08);
    junta(cabeca, cinza, 0.30, 0.25, 0, 0.105, 0.08);
    const verde = '#5cff7a';
    const olhos = [-0.14, 0.14].map((x) => {
      const lente = metal('#16321c', { emissive: verde });
      caixa(cabeca, lente, x, 0.26, 0.242, 0.104, 0.054, 0.027, 0.014);
      return lente;
    });
    caixa(torso, escuro, 0.28, 0.02, 0.415, 0.30, 0.12, 0.025, 0.018);
    const leds = [0.18, 0.25, 0.32, 0.39].map((x) => {
      const lente = metal('#3b1110', { emissive: '#ff3a2a' });
      malha(torso, new THREE.SphereGeometry(0.021, 8, 6), lente, x, 0.02, 0.431);
      return lente;
    });
    const luz = new THREE.PointLight(verde, 0, 2, 2);
    luz.position.set(0, 0.28, 0.35);
    cabeca.add(luz);

    const bracos = [];
    for (const lado of [-1, 1]) {
      const x = lado * 0.72;
      const cai = lado < 0;
      const ombro = vetor(x, 0.32, 0);
      const cotovelo = vetor(lado * 0.87, -0.22, cai ? 0.10 : 0.32);
      const pulso = vetor(lado * 0.90, cai ? -0.78 : -0.38, cai ? 0.27 : 0.77);
      junta(torso, ferrugem, ...ombro, 0.227, 0.36);
      junta(torso, cinza, x + lado * 0.18, ombro.y, ombro.z, 0.189, 0.08);
      const braco = new THREE.Group();
      braco.position.copy(ombro);
      torso.add(braco);
      bracos.push(braco);
      // Do espaço do torso para o pivô no ombro.
      cotovelo.sub(ombro);
      pulso.sub(ombro);
      junta(braco, ferrugem, ...cotovelo, 0.137, 0.265);
      haste(braco, escuro, vetor(0, 0, 0), cotovelo, 0.147);
      haste(braco, escuro, cotovelo, pulso, 0.106);
      const antebraco = caixa(braco, claro, ...cotovelo.clone().lerp(pulso, 0.53), 0.31, 0.405, 0.34, 0.056);
      antebraco.quaternion.setFromUnitVectors(vetor(0, 1, 0), cotovelo.clone().sub(pulso).normalize());
      const A = vetor(lado * 0.15, -0.12, 0.08);
      const B = cotovelo.clone().add(vetor(lado * 0.16, 0, 0.06));
      haste(braco, aco, A, B, 0.027);
      haste(braco, ferrugem, A, A.clone().lerp(B, 0.63), 0.048);
      const garra = new THREE.Group();
      garra.position.copy(pulso);
      garra.quaternion.copy(antebraco.quaternion);
      braco.add(garra);
      caixa(garra, ferrugem, 0, 0, 0, 0.21, 0.13, 0.20);
      for (const dente of [-1, 1]) {
        caixa(garra, escuro, dente * 0.09, -0.11, 0, 0.072, 0.19, 0.13).rotation.z = dente * 0.17;
        caixa(garra, aco, dente * 0.083, -0.20, 0, 0.067, 0.11, 0.12).rotation.z = -dente * 0.63;
      }

      const quadril = vetor(lado * 0.38, 0.56, -0.06);
      const joelho = vetor(lado * 0.48, cai ? 0.65 : 0.86, cai ? 0.62 : 0.55);
      const tornozelo = vetor(lado * 0.56, 0.18, cai ? 1.10 : 0.92);
      junta(obj, ferrugem, ...joelho, 0.166, 0.36);
      for (const [a, b, mat, largura] of [[quadril, joelho, cinza, 0.36], [joelho, tornozelo, claro, 0.30]]) {
        haste(obj, escuro, a, b, 0.128);
        const chapa = caixa(obj, mat, ...a.clone().lerp(b, 0.5), largura, a.distanceTo(b) * 0.77, 0.30, 0.047);
        chapa.quaternion.setFromUnitVectors(vetor(0, 1, 0), b.clone().sub(a).normalize());
      }
      caixa(obj, escuro, tornozelo.x, 0.052, tornozelo.z + 0.12, 0.38, 0.104, 0.51, 0.04);
      caixa(obj, cinza, tornozelo.x, 0.14, tornozelo.z + 0.17, 0.36, 0.14, 0.43, 0.055);
    }

    hera(torso, cabeca, metal('#464b29'), r);

    obj.updateMatrixWorld(true);
    const cabos = [metal('#292b25'), metal('#3d3930'), metal('#514739')];
    for (let i = 0; i < 6; i++) {
      const x = 0.19 + i * 0.062;
      const inicio = obj.worldToLocal(torso.localToWorld(vetor(x, -0.08 - i * 0.064, i < 3 ? 0.41 : 0.36)));
      const fimPadrao = vetor(0.83 + i * 0.15 + r() * 0.14, 0.045, 1.43 + i * 0.18 + r() * 0.16);
      const fim = s.cabos_ate?.[i] ? obj.worldToLocal(new THREE.Vector3(...s.cabos_ate[i])) : fimPadrao;
      const apoio = fim.clone().lerp(vetor(0.94 + i * 0.076, 0.071, 1.14 + i * 0.10), 0.40);
      apoio.y = 0.056 + i * 0.006;
      const curva = new THREE.CatmullRomCurve3([
        inicio, inicio.clone().add(vetor(0.25 + i * 0.052, -0.10, 0.11 + i * 0.025)),
        vetor(0.92 + i * 0.10, 0.27 + i * 0.026, 0.49 + i * 0.11),
        apoio, fim,
      ]);
      const raio = 0.021 + r() * 0.014;
      malha(obj, new THREE.TubeGeometry(curva, 25, raio, 8, false), cabos[i % cabos.length]);
      const colar = malha(obj, new THREE.CylinderGeometry(raio * 1.4, raio * 1.5, 0.085, 10), ferrugem, ...inicio);
      colar.quaternion.setFromUnitVectors(vetor(0, 1, 0), curva.getTangent(0));
      torso.attach(colar);
    }

    const { clamp, degToRad, lerp, smoothstep } = THREE.MathUtils;
    const torsoBaseX = torso.rotation.x;
    const cabecaBase = cabeca.rotation.clone();
    const alvo = s.olhar_para ? vetor(...s.olhar_para) : null;
    const direcao = vetor(0, 0, 0);
    const limite = degToRad(35);
    const quedas = [0.20, 0.43, 0.67, 0.91];
    const pulso = (t, inicio, pico, fim) =>
      smoothstep(t, inicio, pico) * (1 - smoothstep(t, pico, fim));
    let multiplicador = 1;
    let ligado = null;
    const props = {
      olhos: (valor) => { multiplicador = clamp(valor, 0, 1); },
      ligado: (valor) => { ligado = clamp(valor, 0, 1); },
    };
    function tick(t) {
      const manual = ligado !== null;
      const animar = manual || Number.isFinite(s.ligar);
      const decorrido = t - (Number.isFinite(s.ligar) ? s.ligar : 0);
      const acordado = manual ? ligado : smoothstep(decorrido, 1.2, 3.5);
      let partida = 1;
      if (animar) {
        const vivo = Math.max(0, decorrido - (manual ? 0 : 3.5));
        const tranco = manual ? 0 : pulso(decorrido, 3.14, 3.34, 3.5);
        const rampa = smoothstep(vivo, 0, 0.5);
        torso.rotation.x = torsoBaseX + degToRad(
          13 * acordado + 1.1 * tranco + 1.5 * acordado * rampa * Math.sin(vivo * 2 * Math.PI / 3),
        );

        let giro = degToRad(10);
        let inclinacao = 0;
        let ladoTerminal = 1;
        if (alvo) {
          ladoTerminal = obj.worldToLocal(direcao.copy(alvo)).x < cabeca.position.x ? 0 : 1;
          torso.worldToLocal(direcao.copy(alvo)).sub(cabeca.position);
          const distanciaYZ = Math.hypot(direcao.y, direcao.z);
          giro = Math.atan2(direcao.x, direcao.z < 0 ? -distanciaYZ : distanciaYZ);
          inclinacao = Math.atan2(-direcao.y, Math.abs(direcao.z));
        }
        const ajuste = degToRad(
          6 * pulso(vivo, 0.55, 0.85, 1.25) -
          5 * pulso(vivo, 2.2, 2.52, 3.0) +
          3 * pulso(vivo, 4.1, 4.42, 4.9),
        );
        // Os ângulos miram pelo eixo +Z do visor na ordem XYZ da pose original.
        cabeca.rotation.set(
          clamp(lerp(cabecaBase.x, clamp(inclinacao, -limite, limite), acordado) - degToRad(2.5) * tranco, -limite, limite),
          lerp(cabecaBase.y, clamp(clamp(giro, -limite, limite) + ajuste, -limite, limite), acordado),
          cabecaBase.z * (1 - acordado),
        );
        const gesto = degToRad(25) * acordado * pulso(vivo, 0.75, 2.85, 3.85);
        bracos[0].rotation.x = 0 - (ladoTerminal === 0 ? gesto : 0);
        bracos[1].rotation.x = 0 - (ladoTerminal === 1 ? gesto : 0);

        if (manual) {
          partida = ligado;
        } else {
          partida = smoothstep(decorrido, 0, 0.09);
          for (const queda of quedas) {
            partida *= 1 - 0.98 * pulso(decorrido, queda - 0.04, queda, queda + 0.07);
          }
        }
      }
      olhos.forEach((lente, i) => {
        const onda = 0.5 + 0.5 * Math.cos((t - 0.50 - i * 0.53) * Math.PI * 2 / (3.6 - i * 0.38));
        const fase = THREE.MathUtils.euclideanModulo(t - i * 0.43 + 2.7, 8.1);
        const falha = 1 - 0.93 * Math.max(0, 1 - Math.abs(fase - 6.3) / 0.075);
        const brilhoVivo = 2.35 * onda ** 2 * falha;
        const brilho = animar && !manual
          ? lerp(2.35, brilhoVivo, smoothstep(decorrido, 1, 1.2))
          : brilhoVivo;
        lente.emissiveIntensity = brilho * partida * multiplicador;
      });
      leds.forEach((lente, i) => {
        const fase = THREE.MathUtils.euclideanModulo(t + i * 0.21, 0.61 + i * 0.34);
        const brilhoVivo = fase < 0.13 + i * 0.035 ? 2.0 : 0.07;
        const inicio = 0.15 + i * 0.22;
        lente.emissiveIntensity = animar && !manual
          ? lerp(2 * smoothstep(decorrido, inicio, inicio + 0.09), brilhoVivo, smoothstep(decorrido, 1, 1.2))
          : brilhoVivo * partida;
      });
      luz.intensity = 0.29 * Math.max(...olhos.map((lente) => lente.emissiveIntensity));
    }
    tick(0);
    return { obj, props, tick };
  },
};
