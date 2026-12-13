import * as THREE from 'three';
import { rng } from './util.js';

const standard = (color, roughness = 0.8, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

function mesh(group, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.receiveShadow = true;
  object.castShadow = true;
  group.add(object);
  return object;
}

function box(group, material, x, y, z, width, height, depth) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  if (material.map) {
    const uv = geometry.attributes.uv;
    const dimensions = [[depth, height], [depth, height], [width, depth],
      [width, depth], [width, height], [width, height]];
    dimensions.forEach(([u, v], face) => {
      for (let i = face * 4; i < face * 4 + 4; i++) {
        uv.setXY(i, uv.getX(i) * u / 1.8, uv.getY(i) * v / 1.38);
      }
    });
  }
  return mesh(group, geometry, material, x, y, z);
}

function masonry(seed, paving = false, desgaste = 0, tijolo, rugosidade) {
  const width = 512, height = 384;
  const random = rng(seed);
  const makeCanvas = () => Object.assign(document.createElement('canvas'), { width, height });
  const color = makeCanvas(), relief = makeCanvas();
  const paint = color.getContext('2d'), bump = relief.getContext('2d');
  const rough = rugosidade && Object.assign(makeCanvas(), { height: 512 });
  const surface = rough?.getContext('2d');
  const cinza = (value) => {
    const nivel = Math.round(value * 255);
    return `rgb(${nivel},${nivel},${nivel})`;
  };
  if (surface) {
    surface.scale(1, rough.height / height);
    surface.fillStyle = cinza(rugosidade.junta);
    surface.fillRect(0, 0, width, height);
  }
  paint.fillStyle = tijolo?.argamassa ?? (paving ? '#393523' : '#28261c');
  paint.fillRect(0, 0, width, height);
  bump.fillStyle = '#292929';
  bump.fillRect(0, 0, width, height);
  const rows = tijolo?.fileiras ?? (paving ? 4 : 12);
  const columns = tijolo?.colunas ?? (paving ? 4 : 5);
  const stepX = width / columns, stepY = height / rows;
  const junta = tijolo?.junta ?? 1;
  for (let row = 0; row < rows; row++) {
    const joints = Array.from({ length: columns }, () => (random() - 0.5) * stepX * 0.27);
    for (let col = -1; col <= columns; col++) {
      const x = (col + (row % 2) * 0.5) * stepX + joints[(col + columns) % columns];
      const y = row * stepY;
      const next = (col + 1 + (row % 2) * 0.5) * stepX + joints[(col + 1) % columns];
      const variation = random();
      const tom = 45 + Math.floor(variation * 48) + desgaste * (variation - 0.55) * 27;
      const shade = tijolo ? 69 + (tom - 69) * tijolo.variacao : tom;
      const fill = (p, value, inset) => {
        p.fillStyle = value;
        p.beginPath();
        inset *= junta;
        p.roundRect(x + inset, y + inset, next - x - inset * 2, stepY - inset * 2, 3 * junta);
        p.fill();
      };
      fill(paint, `rgb(${shade + 12},${shade + (paving ? 8 : 0)},${shade - 12})`, 2);
      if (desgaste) {
        fill(paint, `rgba(187,155,105,${desgaste * 0.16})`, 2);
        fill(paint, `rgb(${shade + 12},${shade + (paving ? 8 : 0)},${shade - 12})`, 3.4);
      }
      fill(bump, '#777777', 1.5);
      fill(bump, '#b5b5b5', 3.5);
      if (surface) {
        const face = THREE.MathUtils.lerp(rugosidade.face_min, rugosidade.face_max, variation);
        fill(surface, cinza(face), 2);
      }
    }
  }
  for (const [p, strength] of [[paint, 26], [bump, 16]]) {
    const pixels = p.getImageData(0, 0, width, height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const x = (i / 4) % width, y = Math.floor(i / 4 / width);
      const value = (random() - 0.5) * strength + Math.sin(x * 0.21 + y * 0.16) * 4 + Math.sin(x * 0.41 - y * 0.38) * 3
        + desgaste * (Math.sin(x * 0.052 + Math.sin(y * 0.07)) * Math.sin(y * 0.043 - x * 0.018) * 9 - 3)
        + (tijolo?.sujeira ?? 0) * (Math.sin(x * 0.025 + Math.sin(y * 0.033)) * Math.sin(y * 0.033) - 1);
      for (let c = 0; c < 3; c++) pixels.data[i + c] += value;
    }
    p.putImageData(pixels, 0, 0);
  }
  const texture = (canvas) => {
    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    return map;
  };
  const map = texture(color);
  map.colorSpace = THREE.SRGBColorSpace;
  if (surface && rugosidade.manchas) {
    const pixels = surface.getImageData(0, 0, rough.width, rough.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      if (pixels.data[i + 1] >= 255 * rugosidade.junta - 0.5) continue;
      const u = (i / 4 % rough.width) / rough.width * 2 * Math.PI;
      const v = Math.floor(i / 4 / rough.width) / rough.height * 2 * Math.PI;
      const umido = 0.5 + 0.5 * Math.sin(2 * u + Math.sin(v)) * Math.cos(v - u);
      const valor = pixels.data[i + 1] - 255 * rugosidade.manchas * umido;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = valor;
    }
    surface.putImageData(pixels, 0, 0);
  }
  return { map, bumpMap: texture(relief), bumpScale: tijolo?.relevo ?? (paving ? 0.035 : 0.032),
    ...(rough ? { roughnessMap: texture(rough) } : {}) };
}

function rod(group, material, a, b, radius) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const delta = end.clone().sub(start);
  const mid = start.addScaledVector(delta, 0.5);
  const object = mesh(group, new THREE.CylinderGeometry(radius, radius, delta.length(), 10), material, ...mid);
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return object;
}

function windowBay(group, materials, x, y, width, height, colors, z = 0, emissao = 0.26) {
  const { iron, stone, wood } = materials;
  box(group, stone, x, y, z + 0.055, width + 0.22, height + 0.22, 0.14);
  box(group, iron, x, y, z + 0.13, width, height, 0.055);
  const panes = colors.map((color) => standard(color, 0.24, { emissive: color, emissiveIntensity: emissao }));
  for (let col = 0; col < 2; col++) {
    for (let row = 0; row < 3; row++) {
      box(group, panes[(col + row * 2) % panes.length],
        x + (col - 0.5) * width / 2, y + (row - 1) * height / 3, z + 0.166,
        width / 2 - 0.052, height / 3 - 0.049, 0.026);
    }
  }
  for (const dx of [-0.5, 0, 0.5]) box(group, wood, x + dx * width, y, z + 0.194, 0.048, height + 0.045, 0.07);
  for (const dy of [-0.5, -1 / 6, 1 / 6, 0.5]) box(group, wood, x, y + dy * height, z + 0.194, width, 0.045, 0.07);
  box(group, stone, x, y - height / 2 - 0.07, z + 0.12, width + 0.33, 0.12, 0.37);
}

function pointedArch(group, material, x, z) {
  const span = 0.61, spring = 1.66, crown = 2.38;
  const profile = (shape, trim, reverse) => {
    const edge = span - trim;
    const path = [[-edge, 0], [-edge, spring], [-edge, spring + 0.31 - trim],
      [-0.19, crown - 0.18 - trim], [0, crown - trim], [0.19, crown - 0.18 - trim],
      [edge, spring + 0.31 - trim], [edge, spring], [edge, 0]];
    if (reverse) path.reverse();
    shape.moveTo(...path[0]);
    for (const point of path.slice(1)) shape.lineTo(...point);
    shape.closePath();
  };
  const surround = new THREE.Shape();
  profile(surround, -0.18, false);
  const hole = new THREE.Path();
  profile(hole, 0, true);
  surround.holes.push(hole);
  mesh(group, new THREE.ExtrudeGeometry(surround, { depth: 0.20, bevelEnabled: false }), material, x, 0, z);
  const darkness = new THREE.Shape();
  profile(darkness, -0.045, false);
  mesh(group, new THREE.ShapeGeometry(darkness), new THREE.MeshBasicMaterial({ color: '#060603' }), x, 0.006, z + 0.018);
}

function rail(group, material, a, b, base, height = 0.64) {
  const [x, z] = a, [u, v] = b;
  for (const y of [base + 0.1, base + height]) rod(group, material, [x, y, z], [u, y, v], 0.025);
  const count = Math.ceil(Math.hypot(u - x, v - z) / 0.16);
  for (let i = 0; i <= count; i++) {
    const t = i / count, px = THREE.MathUtils.lerp(x, u, t), pz = THREE.MathUtils.lerp(z, v, t);
    rod(group, material, [px, base, pz], [px, base + height + (i % count === 0 ? 0.06 : 0)], i % count === 0 ? 0.034 : 0.013);
  }
}

function balcony(group, { stone, iron }, x, y, width) {
  box(group, stone, x, y, 0.41, width, 0.15, 0.84);
  rail(group, iron, [x - width / 2, 0.83], [x + width / 2, 0.83], y);
  for (const side of [-1, 1]) {
    const edge = x + side * width / 2;
    rail(group, iron, [edge, 0.83], [edge, 0.1], y);
    rod(group, iron, [edge, y - 0.05, 0.69], [edge, y - 0.68, 0.05], 0.044);
  }
}

// Estudo visual: gokayfem/glsl-studies, wear/16_water_staining (MIT).
// Máscara própria de escorrimento e infiltração, aplicada sobre a alvenaria.
function aplicarUmidade(material, intensidade, manchas) {
  if (manchas) material.customProgramCacheKey = () => 'beco-umidade-manchas';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.becoUmidade = { value: intensidade };
    if (manchas) shader.uniforms.becoManchas = { value: new THREE.Vector2(manchas.base, manchas.topo) };
    shader.vertexShader = 'varying vec3 becoPos;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nbecoPos = (modelMatrix * vec4(position, 1.0)).xyz;',
    );
    shader.fragmentShader = 'varying vec3 becoPos;\nuniform float becoUmidade;\n'
      + (manchas ? 'uniform vec2 becoManchas;\n' : '') + shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float h = becoPos.y;
      float x = becoPos.z + 1.7 * becoPos.x;
      float borda = sin(x * 2.2) * 0.34 + sin(x * 7.9 + h * 3.0) * 0.11;
      float base = 1.0 - smoothstep(0.18, 1.12, h + borda);
      float estrias = smoothstep(0.55, 0.94, sin(x * 12.4 + sin(x * 3.1)));
      float faixa = smoothstep(0.0, 0.75, h) * (1.0 - smoothstep(2.15, 2.85, h + borda));
      float mancha = clamp(base * 0.62 + estrias * faixa * 0.58, 0.0, 1.0);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.38, 0.53, 0.33), mancha * becoUmidade);
      ${manchas ? `
      float irregular = 0.72 + 0.17 * sin(x * 4.1 + h * 2.3) + 0.11 * sin(x * 6.7 - h * 4.9);
      float sujeiraBase = (1.0 - smoothstep(0.02, 0.95, h + borda * 0.45)) * becoManchas.x;
      diffuseColor.rgb *= (1.0 - sujeiraBase) * (1.0 - becoManchas.y * irregular * smoothstep(1.8, 5.6, h));
      ` : ''}`,
    );
  };
}

function aplicarDesgasteBatente(material, fachada, intensidade) {
  const compilar = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'beco-umidade-batente';
  material.onBeforeCompile = (shader, renderer) => {
    compilar(shader, renderer);
    shader.uniforms.becoBatente = { value: intensidade };
    shader.uniforms.becoMundoParaFachada = { value: fachada.matrixWorld.clone().invert() };
    shader.fragmentShader = 'uniform float becoBatente;\nuniform mat4 becoMundoParaFachada;\n'
      + shader.fragmentShader.replace('#include <alphamap_fragment>', `
      vec3 posFachada = (becoMundoParaFachada * vec4(becoPos, 1.0)).xyz;
      float lateral = abs(abs(posFachada.x + 0.03) - 0.70);
      float contato = (1.0 - smoothstep(0.05, 0.28, lateral))
        * (1.0 - smoothstep(1.5, 2.1, posFachada.y)) * smoothstep(-0.35, -0.04, posFachada.z);
      diffuseColor.rgb *= 1.0 - becoBatente * contato * irregular;
      #include <alphamap_fragment>
      `);
  };
}

function facade({ side, umidade = 0, desgaste = 0, metal, tijolo, manchas, rugosidade_mapa, cores = {} }) {
  const g = new THREE.Group();
  const brick = standard(cores.tijolo ?? (side === 'direita' ? '#615b3c' : '#bd9d72'),
    rugosidade_mapa ? 1 : 0.86, masonry(33, false, desgaste, tijolo, rugosidade_mapa));
  if (umidade > 0 || manchas) aplicarUmidade(brick, umidade, manchas);
  if (side === 'esquerda' && manchas?.batente) aplicarDesgasteBatente(brick, g, manchas.batente);
  const stone = standard(cores.pedra ?? '#514e38', 0.71);
  const iron = standard('#302e20', 0.43, { metalness: 0.46 });
  const wood = standard(cores.madeira ?? '#503421', 0.72);
  const materials = { stone, iron, wood };
  if (side === 'esquerda') {
    box(g, brick, 1, 1.65, -0.77, 12, 3.3, 0.2);
    box(g, brick, -2.16, 1.65, -0.33, 3.4, 3.3, 0.66);
    box(g, brick, 5.54, 1.65, -0.33, 10.4, 3.3, 0.66);
    box(g, brick, 0, 2.86, -0.33, 0.88, 0.88, 0.66);
    box(g, brick, 2.1, 5.82, -0.61, 11.9, 5.04, 1.22);
    box(g, brick, -2.45, 4.8, -0.39, 2.8, 9.6, 0.8);
    box(g, brick, 8.7, 5.4, -0.48, 2.2, 10.8, 0.96);
    for (const y of [2.78, 5.1, 8.31]) box(g, stone, 3.62, y, 0.048, 8.0, 0.12, 0.22);
    pointedArch(g, stone, -0.03, 0.005);
    const joints = standard('#24261b', 0.91);
    for (const y of [0.2, 0.43, 0.66, 0.89, 1.12, 1.35, 1.58, 1.8]) {
      for (const x of [-0.73, 0.67]) box(g, joints, x, y, 0.208, 0.15, 0.011, 0.012);
    }
    for (const sign of [-1, 1]) {
      for (const [inner, outer, y, height] of [[0.56, 0.74, 2.00, 0.09], [0.35, 0.50, 2.11, 0.13], [0.17, 0.23, 2.26, 0.14]]) {
        rod(g, joints, [-0.03 + inner * sign, y, 0.207], [-0.03 + outer * sign, y + height, 0.207], 0.009);
      }
    }
    for (const x of [1.46, 3.32]) {
      windowBay(g, materials, x, 3.6, 1.13, 1.99, ['#494923', '#535128', '#413f22']);
    }
    for (const x of [5.25, 6.94, 8.22]) {
      windowBay(g, materials, x, 5.45, 0.64, 1.73, ['#223112', '#2e3b17']);
    }
    balcony(g, materials, 5.32, 2.56, 1.4);
    balcony(g, materials, 6.93, 3.83, 1.48);
    const pipeX = -0.97;
    const metalDetalhe = metal ? standard(metal.cor ?? '#302e20', metal.rugosidade, { metalness: metal.metalicidade }) : iron;
    const cinta = metal?.cinta ? standard(metal.cinta, 0.47, { metalness: metal.metalicidade }) : stone;
    rod(g, metalDetalhe, [pipeX, 0, 0.16], [pipeX, 5.7, 0.16], 0.082);
    for (const y of [0.24, 1.16, 2.92, 4.84, 5.64]) {
      rod(g, cinta, [pipeX, y, 0.16], [pipeX, y + 0.06, 0.16], 0.10);
    }
    rod(g, iron, [0.75, 4.85, 0.12], [0.75, 4.85, 1.23], 0.032);
    rod(g, iron, [0.75, 4.32, 0.12], [0.75, 4.85, 0.74], 0.025);
    for (const offset of [0.19, 0.36, 0.53]) {
      const scroll = mesh(g, new THREE.TorusGeometry(0.085, 0.012, 6, 14), iron, 0.75, 4.74, offset);
      scroll.rotation.y = Math.PI / 2;
    }
    rod(g, iron, [0.75, 4.85, 1.1], [0.75, 4.57, 1.1], 0.014);
    const sign = mesh(g, new THREE.CylinderGeometry(0.29, 0.29, 0.058, 24), metal ? [
      standard('#716044', 0.3, { metalness: metal.metalicidade }), iron, iron,
    ] : iron, 0.75, 4.3, 1.1);
    sign.rotation.x = Math.PI / 2;
    sign.rotation.z = -1.09;
    box(g, brick, 3.85, 8.65, 0.08, 1.95, 1.25, 1.27);
    const tower = mesh(g, new THREE.ConeGeometry(1.13, 3.35, 4), standard(cores.torre ?? '#aaa979', 0.84, {
      ...masonry(76, false, 0, tijolo), emissive: '#5fa62e', emissiveIntensity: cores.emissao_torre ?? 0.16,
    }), 3.85, 10.3, 0.08);
    tower.rotation.y = Math.PI / 4;
    rod(g, iron, [3.85, 11.95, 0.08], [3.85, 12.32, 0.08], 0.032);
    box(g, brick, 5.08, 9.45, -0.79, 0.84, 2.1, 0.82);
    box(g, stone, 5.08, 10.54, -0.79, 0.94, 0.13, 0.91);
    for (const x of [4.84, 5.08, 5.32]) rod(g, stone, [x, 10.58, -0.78], [x, 10.84, -0.78], 0.081);
  } else {
    box(g, brick, -3.55, 4.9, -0.43, 13.1, 9.8, 0.86);
    box(g, brick, -12.82, 3.88, -0.65, 5.5, 7.76, 1.12);
    const dampBrick = standard(cores.tijolo_umido ?? '#49462e', 0.37, masonry(13, false, desgaste, tijolo));
    if (umidade > 0) aplicarUmidade(dampBrick, umidade);
    box(g, dampBrick, -2.52, 2.1, 0.07, 5.25, 4.20, 0.26);
    box(g, stone, -2.52, 4.15, 0.16, 5.25, 0.10, 0.25);
    box(g, brick, -2.85, 7.34, -0.09, 6.15, 5.88, 0.97);
    box(g, brick, -2.85, 4.37, 0.05, 6.22, 0.23, 0.97);
    const bay = new THREE.Group();
    bay.position.set(-3.78, 6.36, 0.53);
    bay.rotation.y = 0.64;
    g.add(bay);
    box(bay, brick, 0, 0, -0.28, 1.88, 2.15, 0.64);
    windowBay(bay, materials, 0, 0, 1.62, 1.92, ['#31421d', '#435621', '#4b6126']);
    windowBay(g, materials, -6.12, 7.79, 0.87, 0.68, ['#596c28', '#334915'], 0.4);
    for (const y of [4.68, 7.22, 8.98]) box(g, stone, -2.85, y, 0.42, 5.92, 0.085, 0.15);
    box(g, stone, -8.1, 3.43, 0.17, 2.15, 0.16, 0.55);
  }
  return g;
}

function endOfAlley({ desgaste = 0, umidade = 0, emissao_janela = 0.26, tijolo, cores = {} }) {
  const g = new THREE.Group();
  const brick = standard(cores.tijolo ?? '#99885d', 0.87, masonry(58, false, desgaste, tijolo));
  if (umidade > 0) aplicarUmidade(brick, umidade);
  const stone = standard(cores.pedra ?? '#645b3f', 0.77);
  const iron = standard('#2e2b1e', 0.46);
  const wood = standard('#34291a', 0.85);
  box(g, brick, -1.95, 4.75, -0.21, 4.9, 9.5, 0.42);
  box(g, brick, 1.33, 4.25, -2.3, 2.25, 8.5, 0.4);
  box(g, brick, -0.08, 9.65, -0.52, 1.22, 1.65, 1.06);
  const roof = mesh(g, new THREE.ConeGeometry(0.87, 2.65, 4), brick, -0.08, 11.8, -0.52);
  roof.rotation.y = Math.PI / 4;
  windowBay(g, { stone, iron, wood }, 0.04, 3.82, 0.60, 0.85,
    ['#b0280b', '#b53d0d', '#ae7717', '#e9820f', '#ecb936', '#df9132'], 0, emissao_janela);
  box(g, stone, -0.42, 2.49, 0.61, 3.6, 0.18, 0.78);
  rail(g, iron, [-2.17, 0.99], [1.35, 0.99], 2.56, 0.52);
  for (const x of [-1.79, -0.98, -0.18, 0.62]) {
    rod(g, iron, [x, 2.4, 0.76], [x - 0.32, 1.95, 0.06], 0.038);
  }
  box(g, stone, 1.0, 0.98, -2.06, 0.91, 1.97, 0.13);
  for (let i = 0; i < 6; i++) box(g, wood, 0.65 + i * 0.14, 0.94, -1.97, 0.131, 1.86, 0.07);
  rod(g, iron, [-0.13, 2.39, 0.64], [-0.13, 2.05, 0.64], 0.021);
  mesh(g, new THREE.ConeGeometry(0.15, 0.14, 8), iron, -0.13, 2.0, 0.64);
  mesh(g, new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: '#e06520' }), -0.13, 1.93, 0.64);
  return g;
}

function sky(nuvens) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    uniforms: nuvens ? {
      ceuBase: { value: new THREE.Color(nuvens.base) },
      ceuHalo: { value: new THREE.Color(nuvens.halo) },
      ...(nuvens.zenite ? { ceuZenite: { value: new THREE.Color(nuvens.zenite) } } : {}),
    } : {},
    fragmentShader: `
      varying vec3 direction;
      float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      ${nuvens ? `
      uniform vec3 ceuBase, ceuHalo;
      ${nuvens.zenite ? 'uniform vec3 ceuZenite;' : ''}
      void main() {
        vec3 d = normalize(direction);
        vec2 p = vec2(d.x + 0.23 * d.z, d.y - 0.16 * d.z) * vec2(9., 13.);
        float n = 0.58 * noise(p) + 0.28 * noise(p * 2.12 + 4.) + 0.14 * noise(p * 4.3 - 7.);
        float halo = pow(max(0., dot(d, normalize(vec3(-0.13, 0.36, -1.)))), 14.);
        float nuvem = smoothstep(0.2, 0.8, n);
        ${nuvens.zenite ? `
        vec3 gradiente = mix(ceuBase, ceuZenite, smoothstep(0.20, 0.84, d.y));
        float massa = noise(p * 0.34 + vec2(5.1, 2.3));
        float haloLargo = pow(halo, 0.55);
        vec3 cor = gradiente * (0.76 + 0.40 * massa)
          + ceuHalo * haloLargo * (0.25 + 0.47 * massa + 0.18 * nuvem);
        ${nuvens.detalhe ? `cor *= mix(1., 0.45 + 1.1 * smoothstep(0.25, 0.75, 0.6 * n + 0.4 * massa), ${Number(nuvens.detalhe).toFixed(3)});` : ''}
        gl_FragColor = vec4(cor, 1.);
        ` : 'gl_FragColor = vec4(ceuBase + ceuHalo * (0.10 + 0.78 * halo) * (0.27 + 0.73 * nuvem), 1.);'}
        #include <colorspace_fragment>
      }` : `
      void main() {
        vec3 d=normalize(direction);
        vec2 p=d.xy*vec2(10.,7.);
        float folds=noise(p+vec2(noise(p*0.65)*2.,noise(p*1.57)));
        float veil=pow(smoothstep(0.48,0.91,folds),3.)*(0.4+0.6*noise(p*3.));
        vec2 stars=d.xy*710.;
        float star=step(0.9986,hash(floor(stars)))*(1.-smoothstep(0.,0.15,length(fract(stars)-0.5)));
        gl_FragColor=vec4(vec3(0.009,0.015,0.002)+veil*vec3(0.010,0.026,0.004)+star*0.055,1.);
        #include <colorspace_fragment>
      }`}`,
  });
  const object = new THREE.Mesh(new THREE.SphereGeometry(47, 32, 16), material);
  object.renderOrder = -10;
  return object;
}

export const PECAS_BECO = {
  beco_fachada: (_ctx, spec) => ({ obj: facade(spec) }),
  beco_fundo: (_ctx, spec) => ({ obj: endOfAlley(spec) }),
  beco_ceu: (_ctx, spec) => ({ obj: sky(spec.nuvens) }),
  beco_piso: (_ctx, { cor = '#b7a57a', desgaste = 0, rugosidade = 0.66, rugosidade_mapa }) => {
    const g = new THREE.Group();
    const stone = standard(cor, rugosidade_mapa ? 1 : rugosidade, masonry(21, true, desgaste, undefined, rugosidade_mapa));
    box(g, stone, 0.32, -0.10, -3.4, 4.66, 0.20, 18.1);
    return { obj: g };
  },
};
