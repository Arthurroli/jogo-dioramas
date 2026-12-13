// Chama/fumaça em pixel art vinda de uma folha de sprite (teste #51 dos salvos do X, Codixel MIT, Claude secundário 06/12).
// As folhas são geradas por experimental/codixel-fogo/gerar.js (12 colunas × 8 linhas, 96 quadros, 24 fps, fundo transparente).
// Na cena: {"tipo": "chama_sprite", "folha": "img:saidas/imagens/codixel/fogueira.png", "em": [x, y, z], "altura": 0.9,
//           "colunas": 12, "quadros": 96, "fps": 24, "fase": 0, "brilho": 1, "luz": {"cor": "#ff9a48", "intensidade": 3, "dist": 5, "y": 0.4}}
// "em" é o pé da chama (base do quadro). A largura sai da proporção do quadro.
// Regras de luz do Pixelcore (#52, MIT, só o método): luz.tremor (m) faz a poça andar com as línguas da chama;
// "faiscas": {"n": 14, "luzes": 3, "altura": 1.2, "cor": "#ffd28a", "brilho": 3} = brasas que sobem; as primeiras `luzes` são luzes reais que caem no chão.
import * as THREE from 'three';
import { imagem } from './recursos.js';
import { ruido } from './util.js';

function chamaSprite(ctx, s) {
  const arq = s.folha.replace(/^img:/, ''), img = imagem(arq);
  const cols = s.colunas ?? 12, n = s.quadros ?? 96, rows = Math.ceil(n / cols), fps = s.fps ?? 24;
  const fw = img.width / cols, fh = img.height / rows, H = s.altura ?? 1, W = H * fw / fh;
  const tx = new THREE.Texture(img);
  tx.colorSpace = THREE.SRGBColorSpace; tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.NearestFilter; tx.generateMipmaps = false;
  tx.repeat.set(1 / cols, 1 / rows); tx.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false, fog: false });
  mat.color.setScalar(s.brilho ?? 1); // >1 compensa o pós escuro do estilo (buffer HDR, sem tone map)
  const sp = new THREE.Sprite(mat); sp.center.set(0.5, 0); sp.scale.set(W, H, 1);
  const [x, y, z] = s.em ?? [0, 0, 0]; sp.position.set(x, y, z);
  const g = new THREE.Group(); g.add(sp);
  let luz = null, I = 0;
  if (s.luz) {
    I = (s.luz.intensidade ?? 2) * ctx.multLuz;
    luz = new THREE.PointLight(s.luz.cor ?? '#ff9a48', I, s.luz.dist ?? 5, 2); luz.position.set(x, y + (s.luz.y ?? H * 0.4), z); g.add(luz);
  }
  // faíscas: quadradinhos emissivos com vida curta; posição só depende de t (render determinístico)
  const F = s.faiscas, fx = [];
  if (F) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 2; const c2 = cv.getContext('2d'); c2.fillStyle = '#fff'; c2.fillRect(0, 0, 2, 2);
    const tf = new THREE.CanvasTexture(cv); tf.magFilter = tf.minFilter = THREE.NearestFilter;
    const cor = new THREE.Color(F.cor ?? '#ffd28a').multiplyScalar(F.brilho ?? 3), tam = F.tamanho ?? 0.035;
    for (let i = 0; i < (F.n ?? 14); i++) {
      const m = new THREE.SpriteMaterial({ map: tf, color: cor, toneMapped: false, fog: false, depthWrite: false });
      const e = new THREE.Sprite(m); e.scale.set(tam, tam, 1); g.add(e);
      let l = null; if (i < (F.luzes ?? 3)) { l = new THREE.PointLight(F.cor ?? '#ffb060', 0, F.dist ?? 1.4, 2); g.add(l); }
      fx.push({ e, l, vida: 0.7 + (i % 5) * 0.13, des: i * 0.377 });
    }
  }
  const tremor = s.luz?.tremor ?? 0, ly = luz ? luz.position.y : 0;
  const fase = s.fase ?? 0;
  return {
    obj: g, props: {},
    tick(t) {
      const f = Math.floor((t + fase) * fps) % n, c = f % cols, r = Math.floor(f / cols);
      tx.offset.set(c / cols, 1 - (r + 1) / rows);
      if (luz) {
        luz.intensity = I * (0.85 + 0.1 * Math.sin(t * 8.7 + fase) + 0.05 * Math.sin(t * 19 + fase));
        if (tremor) luz.position.set(x + ruido(t * 3.1, 7) * tremor, ly + ruido(t * 4.3, 9) * tremor * 0.5, z + ruido(t * 2.7, 11) * tremor);
      }
      const HF = F?.altura ?? H * 0.8, IF = (F?.intensidade ?? 0.5) * ctx.multLuz;
      for (const p of fx) {
        const ciclo = Math.floor((t + p.des) / p.vida), k = ((t + p.des) / p.vida) % 1, sd = ciclo * 13.7 + p.des * 91;
        const ox = ruido(sd, 1) * W * 0.25, oz = ruido(sd, 2) * W * 0.25, deriva = ruido(sd, 3) * 0.25;
        const px = x + ox + deriva * k + Math.sin(k * 9 + sd) * 0.03, py = y + H * 0.15 + HF * (1 - (1 - k) * (1 - k)), pz = z + oz + deriva * 0.4 * k;
        p.e.position.set(px, py, pz); const viva = k < 0.85 && ruido(sd, 4) > -0.5; p.e.visible = viva;
        if (p.l) { p.l.position.set(px, py, pz); p.l.intensity = viva ? IF * (1 - k) : 0; }
      }
    },
  };
}

export const PECAS_CODIXEL = { chama_sprite: chamaSprite };
