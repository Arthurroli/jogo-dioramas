# Jogo de dioramas

Um mapa feito de dioramas 3D que roda direto no navegador. O diorama onde o personagem está fica em destaque no centro; ao atravessar uma ponte para o próximo, a câmera desliza e a luz e o clima mudam junto.

**▶ Jogar: https://arthurroli.github.io/jogo-dioramas/**

![Vila de Natal, com o cemitério e a pedreira ao fundo](captura.jpg)

## Controles

| Tecla | Ação |
|---|---|
| WASD ou setas | Andar |
| Shift | Correr |
| M ou roda do mouse | Ver o mapa inteiro |

Funciona melhor em computador com placa de vídeo. Não há versão para celular (sem controles de toque).

## O que tem

- **3 dioramas** ligados por pontes de madeira: Cemitério da Capela, Vila de Natal e Pedreira.
- **Montagem animada** na abertura: os blocos caem e se encaixam.
- **Foco no diorama ativo**: os outros afundam e escurecem; a cor do céu e o sol mudam para o clima de cada um.
- **Colisão pelo cenário real**: o personagem sobe degraus de até 45 cm, para nas paredes e não entra na água.
- **Capela entrável**: ao entrar, o telhado e as paredes somem e aparece o interior.

## Como foi feito

O jogo usa o motor 3D que eu montei para produzir os vídeos dos meus canais no YouTube: um motor em **JavaScript + [Three.js](https://threejs.org)** que monta cenários inteiros a partir de arquivos JSON, com peças, materiais e luz gerados por código. O jogo reaproveita essas peças sem copiá-las.

Fiz tudo com IA generativa (Claude e Codex) como par de programação: eu defino o que quero, testo, aprovo e corrijo a direção; a IA escreve e revisa o código. Os testes automáticos (Playwright) medem fps, percorrem o mapa e conferem se a página abre sem erro.

```
jogo/       página e lógica do jogo (movimento, câmera, pontes, mapa)
motor/      motor 3D: peças, materiais, luz, clima, personagens, pós-processamento
cenas/      os 3 dioramas descritos em JSON
estilos/    paleta e acabamento
three/      só os arquivos do Three.js que o jogo usa
```

## Sobre os personagens

No projeto original, o personagem e os moradores usam modelos baixados da Quaternius. Os pacotes vieram com licença CC0, mas a licença atual do site deles proíbe redistribuir os arquivos dos modelos. Como um repositório público deixa qualquer pessoa baixar esses arquivos, esta versão troca todos os personagens pelo **manequim procedural do próprio motor**, feito só de código, com passada calculada pela distância andada. Nenhum arquivo de terceiros vai junto.

## Créditos e licenças

- [Three.js](https://github.com/mrdoob/three.js): MIT (`three/LICENSE`).
- Água do motor adaptada de [GarrettGunnell/Water](https://github.com/GarrettGunnell/Water) e [jeantimex/webgpu-water](https://github.com/jeantimex/webgpu-water): MIT (licenças em `referencias/agua-repos/`).
- Todo o resto (cenários, peças, materiais, lógica do jogo): código próprio.
