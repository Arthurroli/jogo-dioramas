import * as THREE from 'three';
import { EASE } from './util.js';

// Mantém a origem da câmera perto do cenário e recicla segmentos atrás dela.
// Cada camada tem seu próprio período e velocidade, em unidades do mundo por segundo.
export function criarParallax(ctx, spec) {
  const partida = ctx.T(spec.partida ?? 0);
  const rampa = spec.rampa ?? 1;
  const camadas = spec.camadas.map(({ objetos, periodo, velocidade, copias = 4, atras = periodo }) => {
    if (!Number.isFinite(periodo) || periodo <= 0 || !Number.isFinite(velocidade) || velocidade <= 0 ||
        !Number.isInteger(copias) || copias < 2 || !Number.isFinite(atras) || atras < 0) {
      throw new Error('parallax_infinito: período e velocidade positivos, ao menos duas cópias e margem válida');
    }
    const segmento = new THREE.Group();
    ctx.scene.add(segmento);
    for (const id of objetos) {
      const obj = ctx.entidades[id]?.obj;
      if (obj?.parent !== ctx.scene) throw new Error(`parallax_infinito: objeto de cena inválido: ${id}`);
      segmento.attach(obj);
    }
    const segmentos = [segmento];
    for (let i = 1; i < copias; i++) {
      const copia = segmento.clone(true);
      ctx.scene.add(copia);
      segmentos.push(copia);
    }
    return { segmentos, periodo, velocidade, atras, comprimento: copias * periodo };
  });
  return (t) => {
    const tempo = Math.max(0, t - partida);
    // Curva suave de distância na saída, fundida com o avanço contínuo.
    const distancia = rampa > 0 && tempo < rampa
      ? tempo * EASE.suave(tempo / rampa)
      : tempo;
    for (const { segmentos, periodo, velocidade, atras, comprimento } of camadas) {
      const fase = (distancia * velocidade) % comprimento;
      segmentos.forEach((segmento, i) => {
        segmento.position.z = atras - THREE.MathUtils.euclideanModulo(atras + i * periodo - fase, comprimento);
      });
    }
  };
}
