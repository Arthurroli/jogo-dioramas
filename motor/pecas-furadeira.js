import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TAU = 2 * Math.PI;
const suavizar = (x) => THREE.MathUtils.smoothstep(x, 0, 1);
const material = (color, metalness = 0) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.45 });

function furadeira(completa = false) {
  const obj = new THREE.Group();
  const tampa = new THREE.Group();
  const rotor = new THREE.Group();
  const mandril = new THREE.Group();
  obj.add(tampa, rotor, mandril);

  const ocre = material('#e89a25');
  const borracha = material('#29354a');
  const aco = material('#a2b0ba', 0.54);
  const cobre = [material('#d86c34', 0.28), material('#f2a152', 0.28)];
  const azul = material('#368add');
  const vermelho = material('#c9474e');
  const fixador = material('#ad762d', 0.3);
  const madeira = ['#593921', '#704725', '#80552c'].map((cor) => material(cor));

  function malha(pai, geometria, acabamento, posicao) {
    const mesh = new THREE.Mesh(geometria, acabamento);
    mesh.position.set(...posicao);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    pai.add(mesh);
    return mesh;
  }

  function caixa(pai, posicao, tamanho, acabamento, raio = 0.04) {
    return malha(pai, new RoundedBoxGeometry(...tamanho, 2, raio), acabamento, posicao);
  }

  function cilindro(pai, x, raio, comprimento, acabamento, lados = 32) {
    const mesh = malha(pai, new THREE.CylinderGeometry(raio, raio, comprimento, lados), acabamento, [x, 0, 0]);
    mesh.rotation.z = -Math.PI / 2;
    return mesh;
  }

  function arco(pai, x, comprimento, interno, externo, inicio, fim, acabamento) {
    const perfil = new THREE.Shape();
    perfil.absarc(0, 0, externo, inicio, fim, false);
    perfil.lineTo(interno * Math.cos(fim), interno * Math.sin(fim));
    perfil.absarc(0, 0, interno, fim, inicio, true);
    perfil.closePath();
    const geometria = new THREE.ExtrudeGeometry(perfil, { depth: comprimento, bevelEnabled: false, curveSegments: 32 });
    const mesh = malha(pai, geometria, acabamento, [x, 0, 0]);
    mesh.rotation.y = Math.PI / 2;
  }

  caixa(obj, [-0.76, -0.93, 0], [0.59, 1.57, 0.61], ocre, 0.12).rotation.z = -0.19;
  caixa(obj, [-0.87, -1.02, 0.27], [0.41, 0.97, 0.15], borracha, 0.06).rotation.z = -0.19;
  for (let i = 0; i < 5; i++) caixa(obj, [-0.81 - 0.029 * i, -0.70 - 0.15 * i, 0.345], [0.23, 0.027, 0.018], aco, 0.007);
  caixa(obj, [-0.89, -1.72, 0], [1.06, 0.36, 0.80], borracha, 0.08);
  caixa(obj, [-0.89, -1.60, 0], [1.07, 0.10, 0.81], ocre);
  caixa(obj, [-0.37, -0.54, 0], [0.29, 0.28, 0.38], vermelho);

  arco(tampa, -1.33, 2.12, 0.48, 0.59, Math.PI / 2, 3 * Math.PI / 2, ocre);
  arco(obj, -1.33, 2.12, 0.48, 0.59, -Math.PI / 2, Math.PI / 2, ocre);
  for (let i = 0; i < 5; i++) caixa(tampa, [-1.17 + i * 0.115, 0, 0.589], [0.059, 0.30, 0.021], borracha, 0.008);
  cilindro(obj, -1.38, 0.57, 0.13, ocre);
  cilindro(obj, 0.82, 0.54, 0.18, borracha);
  cilindro(obj, 0.97, 0.44, 0.17, aco, 24);
  cilindro(mandril, 1.16, 0.31, 0.28, borracha, 16);
  for (let i = 0; i < 16; i++) {
    const angulo = i * TAU / 16;
    caixa(mandril, [1.16, 0.308 * Math.sin(angulo), 0.308 * Math.cos(angulo)], [0.22, 0.059, 0.042], aco, 0.008).rotation.x = -angulo;
  }
  cilindro(mandril, 1.46, 0.09, 0.38, aco, 6);
  cilindro(mandril, 1.86, 0.054, 0.45, aco, 8);

  if (!completa) {
    arco(obj, -1.02, 1.55, 0.35, 0.465, 0.9, 2.15, azul);
    arco(obj, -1.02, 1.55, 0.35, 0.465, 4.15, 5.40, vermelho);
    cilindro(rotor, 0.15, 0.087, 2.38, aco);
    cilindro(rotor, -0.23, 0.22, 1.12, aco, 18);
    for (let i = 0; i < 13; i++) cilindro(rotor, -0.76 + i * 0.083, 0.242, 0.024, borracha, 18);
    for (let lobo = 0; lobo < 3; lobo++) {
      const angulo = lobo * TAU / 3;
      for (let i = 0; i < 12; i++) {
        caixa(rotor, [-0.76 + i * 0.089, 0.25 * Math.sin(angulo), 0.25 * Math.cos(angulo)],
          [0.06, 0.17, 0.11], cobre[i % 2], 0.014).rotation.x = -angulo;
      }
    }
    cilindro(rotor, -0.92, 0.20, 0.17, cobre[1], 12);
  }

  for (let i = 0; i < 9; i++) caixa(obj, [2.59, (i - 4) * 0.51, 0], [0.77, 0.50, 8], madeira[i % 3], 0.015);
  caixa(obj, [2.18, 0, 0], [0.046, 5.20, 0.55], fixador, 0.02);
  for (const y of [0, -0.76, 0.78]) {
    cilindro(obj, 2.13, 0.132, 0.08, aco, 12).position.y = y;
    caixa(obj, [2.087, y, 0], [0.013, 0.16, 0.029], borracha, 0.005);
  }

  if (completa) {
    const engrenagens = new THREE.Group();
    const planetas = new THREE.Group();
    const embreagem = new THREE.Group();
    const garras = new THREE.Group();
    const bateria = new THREE.Group();
    const painel = obj.children.filter((mesh) => mesh.isMesh && mesh.position.x > 2);
    obj.add(engrenagens, embreagem, garras, bateria);
    engrenagens.add(planetas);
    const amarelo = material('#ffbd37');
    const escuro = material('#202846');
    const claro = material('#cbd9eb', 0.35);
    const pulso = new THREE.MeshStandardMaterial({ color: '#65efe8', emissive: '#22a9a1', emissiveIntensity: 0 });
    const bobinas = [];
    cilindro(rotor, -0.92, 0.11, 0.9, claro);
    caixa(rotor, [-0.92, 0.126, 0], [0.54, 0.24, 0.33], azul, 0.035);
    caixa(rotor, [-0.92, -0.126, 0], [0.54, 0.24, 0.33], vermelho, 0.035);
    for (let i = 0; i < 4; i++) {
      const bobina = new THREE.Group();
      bobina.rotation.x = i * TAU / 4 + TAU / 8;
      rotor.parent.add(bobina);
      bobinas.push(bobina);
      for (let volta = 0; volta < 9; volta++) {
        caixa(bobina, [-1.20 + volta * 0.065, 0.37, 0], [0.046, 0.13, 0.24], cobre[volta % 2], 0.019);
      }
      caixa(bobina, [-0.92, 0.30, 0], [0.58, 0.07, 0.26], claro);
    }

    function rodaDentada(pai, x, raio, dentes, acabamento) {
      const roda = new THREE.Group();
      roda.position.x = x;
      pai.add(roda);
      cilindro(roda, 0, raio, 0.11, acabamento, dentes * 2);
      for (let i = 0; i < dentes; i++) {
        const a = i * TAU / dentes;
        caixa(roda, [0, raio * Math.cos(a), raio * Math.sin(a)], [0.12, 0.061, raio * 2.8 / dentes], acabamento, 0.008).rotation.x = a;
      }
      return roda;
    }

    arco(engrenagens, -0.26, 0.36, 0.40, 0.46, 0, TAU, escuro);
    for (let i = 0; i < 34; i++) {
      const a = i * TAU / 34;
      caixa(engrenagens, [0.028, 0.408 * Math.cos(a), 0.408 * Math.sin(a)], [0.13, 0.065, 0.038], claro, 0.006).rotation.x = a;
    }
    const sol = rodaDentada(engrenagens, 0.028, 0.095, 10, amarelo);
    const satelites = [];
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3;
      const roda = rodaDentada(planetas, 0.028, 0.128, 12, claro);
      roda.position.y = 0.237 * Math.cos(a);
      roda.position.z = 0.237 * Math.sin(a);
      cilindro(roda, 0.075, 0.041, 0.06, vermelho);
      satelites.push(roda);
    }
    const curva = [];
    for (let i = 0; i <= 210; i++) {
      const u = i / 210;
      curva.push(new THREE.Vector3(0.15 + 0.55 * u, 0.34 * Math.sin(u * TAU * 5), 0.34 * Math.cos(u * TAU * 5)));
    }
    const mola = malha(embreagem, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curva), 210, 0.036, 8, false), claro, [0, 0, 0]);
    const anel = new THREE.Group();
    embreagem.add(anel);
    arco(anel, 0.64, 0.14, 0.37, 0.49, 0, TAU, amarelo);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      caixa(anel, [0.71, 0.484 * Math.cos(a), 0.484 * Math.sin(a)], [i % 3 ? 0.04 : 0.09, 0.015, 0.035], escuro, 0.004).rotation.x = a;
    }
    const ajustando = (t) => suavizar((t - 13.3) / 1.45) * TAU / 4;
    arco(garras, 0.88, 0.09, 0.28, 0.37, 0, TAU, cobre[1]);
    const mordentes = [];
    for (let i = 0; i < 3; i++) {
      const suporte = new THREE.Group();
      suporte.rotation.x = i * TAU / 3;
      garras.add(suporte);
      const garra = caixa(suporte, [1.14, 0.19, 0], [0.53, 0.095, 0.13], claro, 0.027);
      garra.rotation.z = -0.38;
      mordentes.push(garra);
    }
    for (let i = 0; i < 4; i++) {
      cilindro(bateria, -0.86, 0.09, 0.72, azul).position.set(-0.86, -1.72, (i - 1.5) * 0.19);
      cilindro(bateria, -0.48, 0.068, 0.04, claro).position.set(-0.48, -1.72, (i - 1.5) * 0.19);
    }
    for (const [i, cor] of [vermelho, pulso, amarelo].entries()) {
      const cabo = new THREE.CatmullRomCurve3([[-0.48,-1.65,0.22],[-0.77,-1.45,0.17],[-0.60,-0.79,0.16],[-0.74,-0.24,0.12],[-0.94,-0.17,0.04]]
        .map(([x,y,z]) => new THREE.Vector3(x, y, z + (i - 1) * 0.064)));
      malha(bateria, new THREE.TubeGeometry(cabo, 32, 0.020, 6, false), cor, [0, 0, 0]);
    }
    const carenagem = obj.children.filter((mesh) => mesh.isMesh && !painel.includes(mesh) && mesh.position.y === 0);
    const pega = obj.children.filter((mesh) => mesh.isMesh && mesh.position.y < 0 && !painel.includes(mesh));
    const ponta = mandril.children.slice(-2);
    return { obj, tick(t) {
      const aberta = t >= 4 && t < 24.5;
      const transmissao = t >= 8 && t < 12.5;
      const ajuste = t >= 12.5 && t < 16.5;
      const preensao = t >= 16.5 && t < 19.5;
      const energia = t >= 19.5 && t < 22.5;
      const limite = t >= 22.5 && t < 24.5;
      tampa.visible = !aberta;
      carenagem.forEach((mesh) => { mesh.visible = !aberta; });
      pega.forEach((mesh) => { mesh.visible = !energia; });
      painel.forEach((mesh) => { mesh.visible = !aberta || energia || limite; });
      bobinas.forEach((bobina, i) => {
        bobina.visible = aberta && (!transmissao || i < 2);
        const intensidade = 0.85 + 0.15 * Math.sin(t * 8 - i * Math.PI / 2);
        bobina.scale.set(1, intensidade, 1);
      });
      rotor.visible = aberta;
      engrenagens.visible = aberta && t >= 8;
      embreagem.visible = ajuste || preensao || energia || limite;
      garras.visible = preensao || energia || limite;
      bateria.visible = energia;
      mandril.children.forEach((mesh) => { mesh.visible = !aberta || ponta.includes(mesh); });
      rotor.rotation.x = t * 4.8;
      sol.rotation.x = -t * 5.6;
      planetas.rotation.x = sol.rotation.x * 10 / 44;
      satelites.forEach((roda) => { roda.rotation.x = -(sol.rotation.x - planetas.rotation.x) * 10 / 12; });
      engrenagens.position.x = 0.18 * suavizar((t - 8) / 0.55) * (1 - suavizar((t - 12) / 0.5));
      mola.scale.x = 1 - 0.22 * suavizar((t - 13.3) / 1.45);
      anel.rotation.x = ajustando(t);
      mola.position.x = (1 - mola.scale.x) * 0.68;
      const fechamento = suavizar((t - 17.1) / 0.78);
      mordentes.forEach((garra) => { garra.position.y = 0.23 - 0.08 * fechamento; });
      const giroPonta = limite ? Math.min(t, 23.2) : t;
      mandril.rotation.x = giroPonta * 13;
      garras.rotation.x = mandril.rotation.x * 0.25;
      pulso.emissiveIntensity = energia ? 0.8 + 0.65 * Math.sin(t * 18) : 0;
    } };
  }

  // Integra o giro uma vez para que a captura de qualquer quadro seja determinística.
  const fps = 24;
  const angulos = Array.from({ length: 8 * fps + 1 }, (_, quadro) => {
    const t = quadro / fps;
    const ativo = suavizar(t / 0.4) * (1 - suavizar((t - 7.2) / 0.55));
    const lento = suavizar((t - 2.15) / 0.4) * (1 - suavizar((t - 6) / 0.45));
    return TAU * ativo * (4 - 3.48 * lento) / fps;
  });
  for (let i = 1; i < angulos.length; i++) angulos[i] += angulos[i - 1];

  return {
    obj,
    tick(t) {
      const abertura = suavizar((t - 2) / 0.55) * (1 - suavizar((t - 6) / 0.55));
      tampa.position.set(0, 1.62 * abertura, 0.52 * abertura);
      tampa.rotation.x = -0.33 * abertura;
      const quadro = THREE.MathUtils.clamp(t * fps, 0, angulos.length - 1);
      const inteiro = Math.floor(quadro);
      rotor.rotation.x = THREE.MathUtils.lerp(angulos[inteiro], angulos[Math.ceil(quadro)], quadro - inteiro);
      mandril.rotation.x = rotor.rotation.x;
    },
  };
}

export const PECAS_FURADEIRA = { furadeira: () => furadeira(), furadeira_completa: () => furadeira(true) };
