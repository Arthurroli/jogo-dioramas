// Módulos de galeria a céu aberto, letreiros fictícios e texturas procedurais.
import * as THREE from 'three';
import { rng } from './util.js';

const cache = new Map();
function textura(nome, w, h, pintar) {
  if (cache.has(nome)) return cache.get(nome);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  cache.set(nome, t);
  return t;
}

function montagem() {
  const obj = new THREE.Group();
  function malha(geo, mat, x, y, z) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    obj.add(mesh);
    return mesh;
  }
  const caixa = (w,h,d,x,y,z,mat) => malha(new THREE.BoxGeometry(w,h,d),mat,x,y,z);
  return { obj, props: {}, malha, caixa };
}
const cor = (color) => new THREE.MeshStandardMaterial({ color, roughness: .78 });
const painel = (map, color) => new THREE.MeshBasicMaterial({ map, color: color ?? '#ffffff' });

function vitrine(i) {
  return textura('vitrine'+i, 192, 128, (g,w,h) => {
    const r = rng(i+17);
    const base = g.createLinearGradient(0,0,160,128);
    base.addColorStop(0, '#86a9ac'); base.addColorStop(.5, '#426573'); base.addColorStop(1, '#719ea5');
    g.fillStyle = base; g.fillRect(0,0,w,h);
    for (let j=0; j<34; j++) {
      g.fillStyle = ['#ae7472','#aebdb3','#62a6a6','#adac6a','#466970','#d6a8ad'][j%6];
      g.globalAlpha = .25+r()*.4;
      g.fillRect(r()*w,r()*h,5+r()*22,7+r()*38);
    }
    g.globalAlpha=1;
    g.fillStyle='rgba(41,82,91,.48)';g.fillRect(0,11,w,22);
    g.fillStyle='rgba(219,241,229,.61)';g.fillRect(0,10,w,3);
    g.fillStyle='#a4b2af';
    for (let x=0; x<w; x+=48) g.fillRect(x,0,3,h);
    g.fillRect(0,2,w,3); g.fillRect(0,h-6,w,4);
    g.fillStyle='rgba(184,220,227,.19)';
    g.beginPath(); g.moveTo(10,0); g.lineTo(45,0); g.lineTo(124,h); g.lineTo(91,h); g.fill();
  });
}
const nomes = ['LUME','ORLA','VISTA','ÓRBITA','NÉON','AZULEJO','NACAR','PRISMA'];
function letreiro(i) {
  return textura('letreiro'+i,256,40,(g,w,h) => {
    g.fillStyle=['#147db7','#309f9b','#6643aa','#345f97','#956597','#266887','#367e59','#176caa'][i%8];
    g.fillRect(0,0,w,h);
    g.strokeStyle='#83c9d8'; g.strokeRect(2,2,w-4,h-4);
    g.font='bold 22px sans-serif'; g.textAlign='center'; g.fillStyle='#dbf7ed';
    g.fillText(nomes[i%8],w/2,28);
    for (const x of [20,w-20]) { g.beginPath(); g.arc(x,20,4,0,Math.PI*2); g.fill(); }
  });
}
function lojaDetalhada(i) {
  return textura('loja-detalhada'+i,384,256,(g,w,h)=>{
    const r=rng(81+i);
    const tons=['#798e92','#849991','#8f969a','#706e83','#809aa3'];
    g.fillStyle=tons[i%tons.length];g.fillRect(0,0,w,h);
    g.fillStyle='#53696e';g.fillRect(0,78,w,171);
    g.fillStyle='#88968c';g.fillRect(0,198,w,58);
    const acentos=['#bb5b52','#c4a049','#76a68f','#9a74af','#c38785'];
    for(let x=10;x<w;x+=48){
      g.fillStyle='#a9aca0';g.fillRect(x,100,35,137);
      const c=acentos[(i+Math.floor(x/48))%acentos.length];
      g.fillStyle=c;g.fillRect(x+3,105,28,72);
      g.fillStyle='rgba(251,227,191,.66)';
      g.beginPath();g.ellipse(x+17,128,10,19,0,0,Math.PI*2);g.fill();
      for(let j=0;j<5;j++){
        g.fillStyle=j%2?c:'#d2ba9d';g.fillRect(x+4+r()*16,180+j*9,8+r()*11,3);
      }
      g.fillStyle='#505d5a';g.fillRect(x+32,105,2,130);
    }
    g.fillStyle='rgba(215,243,240,.18)';
    g.beginPath();g.moveTo(2,80);g.lineTo(29,80);g.lineTo(100,245);g.lineTo(46,245);g.fill();
    for(let x=0;x<w;x+=96){
      g.fillStyle='#c4cbc0';g.fillRect(x,76,4,171);
      g.fillStyle='#65747a';g.fillRect(x+4,77,2,169);
    }
    g.fillStyle='#bcc2b2';g.fillRect(0,78,w,4);g.fillRect(0,245,w,6);
    const placa=letreiro(i).image;
    g.drawImage(placa,3,15,w-6,53);
  });
}
function faixaGaleria() {
  return textura('faixa-azul-galeria',512,64,(g,w,h)=>{
    const fundo=g.createLinearGradient(0,0,0,h);
    fundo.addColorStop(0,'#225d7e');fundo.addColorStop(.48,'#168ab1');fundo.addColorStop(1,'#247198');
    g.fillStyle=fundo;g.fillRect(0,0,w,h);
    g.strokeStyle='#69b2c5';g.strokeRect(2,2,w-4,h-4);
    for(let x=30;x<w;x+=58){
      g.save();g.translate(x,32);g.rotate(Math.PI/4);
      g.fillStyle='#cae7df';g.fillRect(-5,-5,10,10);
      g.strokeStyle='#a6d9d8';g.strokeRect(-10,-10,20,20);g.restore();
    }
  });
}
function vidroPainel() {
  return textura('vidro-fachada-vertical',640,768,(g,w,h)=>{
    const r=rng(147);
    for(let x=0;x<w;x+=32){
      const c=72+r()*48;
      for(let y=0;y<h;y+=64){
        const v=Math.round(c+r()*20);
        g.fillStyle=`rgb(${v-20},${v+12},${v+31})`;g.fillRect(x,y,32,64);
        g.strokeStyle='rgba(162,192,194,.64)';g.strokeRect(x+.5,y+.5,31,63);
        g.fillStyle='rgba(205,234,228,.13)';
        g.beginPath();g.moveTo(x+2,y+4);g.lineTo(x+8,y+4);g.lineTo(x+29,y+60);g.lineTo(x+23,y+60);g.fill();
        g.fillStyle='rgba(30,51,72,.25)';g.fillRect(x+27,y+1,3,62);
      }
    }
  });
}
function vidro() {
  return textura('torre-vidro',512,512,(g,w,h)=>{
    const r = rng(45);
    for(let y=0;y<h;y+=32) for(let x=0;x<w;x+=42) {
      const c=44+Math.floor(r()*55);
      g.fillStyle=`rgb(${c},${c+36},${c+51})`; g.fillRect(x,y,42,32);
      g.strokeStyle='#7c9fa9'; g.strokeRect(x+.5,y+.5,41,31);
      g.fillStyle='rgba(137,203,219,.18)';
      g.beginPath(); g.moveTo(x+4,y+2); g.lineTo(x+17,y+2); g.lineTo(x+38,y+29); g.lineTo(x+29,y+29); g.fill();
    }
  });
}

export const PECAS_GALERIA = {
  galeria_fachada(ctx,s) {
    const p=montagem(), n=s.modulos??13, w=s.modulo??4, h=3.25;
    const concreto=cor(s.concreto ?? '#9bb0b4'), moldura=cor(s.moldura ?? '#7b9ca3');
    const sombra=cor('#64777d'), luz= new THREE.MeshBasicMaterial({color:'#b7d7db'});
    for(let i=0;i<n;i++) {
      const x=(i-(n-1)/2)*w;
      for(let andar=0;andar<(s.andares??2);andar++) {
        const y=h*andar;
        const indice=(i+andar*3+(s.seed??0))%8;
        const mapa=s.detalhada ? lojaDetalhada(indice) : vitrine(indice);
        p.caixa(w,3,.28,x,y+1.5,-.1,painel(mapa,s.tinta));
        if (!s.detalhada) p.caixa(w,.47,.16,x,y+2.75,.11,painel(letreiro(indice),s.tinta));
        if (s.detalhada && andar===1 && i===4 && s.seed===0) {
          p.caixa(w*1.04,.85,.23,x,y+.45,1.43,painel(letreiro(0),'#effcff'));
        }
        if (s.detalhada && andar===2 && s.seed===3 && i===10) {
          const placa=p.caixa(1.8,.42,.18,x,y+1.15,1.46,painel(letreiro(4),'#f5aaff'));
          placa.rotation.z=Math.PI/2;
        }
        p.caixa(.09,3,.13,x-w/2,y+1.5,.11,moldura);
        const avancar=s.marquise??1.6;
        p.caixa(w,.22,avancar,x,y+3.08,avancar/2-.24,concreto);
        if(s.detalhada){
          p.caixa(w,.13,.075,x,y+3.025,avancar-.24,sombra);
          p.caixa(w*.94,.019,.075,x,y+2.961,avancar-.39,luz);
          for(const lado of [-.31,.31]){
            p.caixa(.023,.025,avancar*.81,x+w*lado,y+2.96,avancar/2-.25,moldura);
          }
        }
        if (andar>0) {
          p.caixa(w,.17,.11,x,y+.78,1.28,moldura);
          if (s.detalhada) {
            p.caixa(w,.22,.1,x,y+.12,1.31,concreto);
            p.caixa(w,.084,.12,x,y+.86,1.32,cor('#adc2c2'));
            if (andar>=1) p.caixa(w,.34,.09,x,y+.37,1.37,painel(faixaGaleria(),'#ccedee'));

          }
        }
      }
    }
    return p;
  },
  galeria_torre(ctx,s) {
    const p=montagem(), w=s.largura??10, h=s.altura??22, d=s.profundidade??9;
    const t=s.montantes ? vidroPainel() : vidro();
    p.caixa(w,h,d,0,h/2,0,painel(t,s.tinta));
    if(s.quina) {
      const friso=cor('#789fae');
      for(let y=.3;y<h;y+=2.1) p.caixa(w+.03,.055,d+.04,0,y,0,friso);
    }
    return p;
  },
  galeria_piso(ctx,s) {
    const p=montagem(), w=s.largura??20, d=s.profundidade??56;
    const t=textura('galeria-lajota-marmorizada',512,512,(g,width,height)=>{
      const r=rng(27);
      g.fillStyle='#74aeb0'; g.fillRect(0,0,width,height);
      for(let y=0;y<height;y+=64) for(let x=-64;x<width;x+=64){
        const xx=x+(y%128?32:0), v=52+Math.floor(r()*48);
        g.save();
        g.beginPath();g.rect(xx+1,y+1,62,62);g.clip();
        const verniz=g.createLinearGradient(xx,y,xx+46,y+60);
        verniz.addColorStop(0,`rgb(${v-6},${v+37},${v+39})`);
        verniz.addColorStop(.48,`rgb(${v-3},${v+67},${v+47})`);
        verniz.addColorStop(1,`rgb(${v+23},${v+78},${v+78})`);
        g.fillStyle=verniz;g.fillRect(xx,y,64,64);
        for(let i=0;i<12;i++){
          const cx=xx+r()*64,cy=y+r()*64;
          g.save();g.translate(cx,cy);g.rotate(-.4+r()*.8);g.scale(9+r()*24,2+r()*13);
          const mancha=g.createRadialGradient(0,0,0,0,0,1);
          mancha.addColorStop(0,i%3?'rgba(29,105,109,.30)':'rgba(194,237,217,.47)');
          mancha.addColorStop(1,'rgba(100,164,156,0)');
          g.fillStyle=mancha;g.fillRect(-1,-1,2,2);g.restore();
        }
        g.strokeStyle='rgba(21,62,70,.56)';g.strokeRect(xx+1.5,y+1.5,60,60);
        g.strokeStyle='rgba(204,234,224,.36)';g.beginPath();g.moveTo(xx+2,y+2);g.lineTo(xx+62,y+2);
        g.moveTo(xx+2,y+2);g.lineTo(xx+2,y+62);g.stroke();
        g.restore();
      }
    }).clone();
    t.repeat.set(w/5.6,d/5.6); t.rotation=.29; t.needsUpdate=true;
    const piso=p.malha(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({map:t,roughness:.48,emissiveMap:t,emissive:'#ffffff',emissiveIntensity:s.brilho ?? 0}),0,.012,0);
    piso.rotation.x=-Math.PI/2;
    return p;
  },
  galeria_mosaico(ctx,s) {
    const p=montagem();
    const t=textura('mosaico-patio',192,192,(g,w,h)=>{
      g.clearRect(0,0,w,h);
      const r=rng(77);
      for(let y=6;y<h-6;y+=20) for(let x=6;x<w-6;x+=20){
        if(r()<.22) continue;
        g.fillStyle=['#7ab1bf','#aec8ce','#d0e2dd','#588eaf','#81a9c8'][Math.floor(r()*5)];
        g.fillRect(x,y,17,17);
        g.fillStyle='rgba(241,245,223,.42)';g.fillRect(x+2,y+1,12,3);
      }
      g.strokeStyle='rgba(173,211,218,.65)';g.lineWidth=5;g.strokeRect(3,3,w-6,h-6);
    });
    const mat=new THREE.MeshBasicMaterial({map:t,transparent:true,opacity:s.opacidade??.58,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1});
    const m=p.malha(new THREE.PlaneGeometry(s.largura??1.9,s.profundidade??2.4),mat,0,.017,0);
    m.rotation.x=-Math.PI/2;
    return p;
  },
  galeria_palmeira(ctx,s) {
    const p=montagem(), r=rng(s.seed??1), h=s.altura??6;
    const raio=s.raio_copa??2.5;
    const tronco=cor('#89836a');
    const aneis=cor('#736d59');
    const pontos=[];
    const curva=(t)=>new THREE.Vector3(.22*t*t,h*t,.19*Math.sin(Math.PI*t));
    for(let i=0;i<=10;i++) pontos.push(curva(i/10));
    const eixo=new THREE.CatmullRomCurve3(pontos);
    p.malha(new THREE.TubeGeometry(eixo,14,.115,8,false),tronco,0,0,0);
    const anel=new THREE.TorusGeometry(.116,.009,4,8);
    for(let y=.22;y<h-.12;y+=.29){
      const local=eixo.getPointAt(y/h);
      p.malha(anel,aneis,local.x,local.y,local.z).rotation.x=Math.PI/2;
    }
    const vertices=[], cores=[];
    const verdes=['#245c22','#2d6d25','#37792a','#1b4d26','#397536'];
    function folha(a,b,c,d,tom){
      for(const v of [a,b,c,a,c,d]){
        vertices.push(v.x,v.y,v.z);
        cores.push(tom.r,tom.g,tom.b);
      }
    }
    const copa=eixo.getPointAt(1);
    const total=23;
    for(let i=0;i<total;i++){
      const a=i*2.39996+r()*.24;
      const l=raio*(.77+r()*.33);
      const topo=i<6;
      const levantar=(topo?1.3:.54)+r()*.44;
      const cair=topo?.48:1.05+r()*.48;
      const fora=new THREE.Vector3(Math.cos(a),0,Math.sin(a));
      const lado=new THREE.Vector3(-Math.sin(a),0,Math.cos(a));
      const nervura=(t)=>copa.clone().addScaledVector(fora,l*t*(topo?.73:1))
        .add(new THREE.Vector3(0,levantar*Math.sin(t*Math.PI*.85)-cair*t*t,0));
      for(let j=1;j<28;j++){
        const t=j/29, centro=nervura(t), proximo=nervura(t+.035);
        const comprimento=l*(.12+.2*Math.sin(t*Math.PI))*(1-.78*t*t);
        for(const sinal of [-1,1]){
          const corFolha=new THREE.Color(verdes[Math.floor(r()*verdes.length)]);
          const metade=centro.clone().addScaledVector(lado,comprimento*.62*sinal)
            .addScaledVector(fora,comprimento*.32);
          metade.y-=comprimento*.28;
          const ponta=metade.clone().addScaledVector(lado,comprimento*.38*sinal)
            .addScaledVector(fora,comprimento*.24);
          ponta.y-=comprimento*.29;
          const borda=metade.clone().addScaledVector(fora,.063);
          folha(centro,metade,borda,proximo,corFolha);
          corFolha.multiplyScalar(.81);
          for(const v of [metade,ponta,borda]){
            vertices.push(v.x,v.y,v.z);
            cores.push(corFolha.r,corFolha.g,corFolha.b);
          }
        }
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(cores,3));
    geo.computeVertexNormals();
    p.malha(geo,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,
      roughness:.68,emissive:'#10270c',emissiveIntensity:.32}),0,0,0);
    return p;
  },
  galeria_canteiro(ctx,s) {
    const p=montagem(), r=s.raio??1.48, rand=rng(s.seed??1);
    const argamassa=textura('blocos-canteiro',384,96,(g,w,h)=>{
      const r=rng(91);
      g.fillStyle='#748494';g.fillRect(0,0,w,h);
      for(let y=0;y<h;y+=32) for(let x=-32;x<w;x+=32){
        const c=131+Math.floor(r()*48), xx=x+(y===32?16:0);
        g.fillStyle=`rgb(${c},${c+10},${c+25})`;g.fillRect(xx+1,y+1,30,30);
        g.fillStyle='#aab8cb';g.fillRect(xx+2,y+1,28,3);
      }
    }).clone();
    argamassa.repeat.x=4;argamassa.needsUpdate=true;
    const edge=new THREE.MeshStandardMaterial({map:argamassa,roughness:.8}), terra=cor('#40723e');
    p.malha(new THREE.CylinderGeometry(r,r,.27,48),edge,0,.135,0);
    const aro=p.malha(new THREE.TorusGeometry(r-.045,.062,5,48),cor('#a1acbf'),0,.275,0);
    aro.rotation.x=-Math.PI/2;
    p.malha(new THREE.CylinderGeometry(r*.9,r*.9,.09,30),terra,0,.268,0);
    const folhas=[cor('#246642'),cor('#368449'),cor('#508c49')];
    const flores=[cor('#ce8199'),cor('#a94f79'),cor('#d9bfc5')];
    const geo=new THREE.IcosahedronGeometry(1,0);
    const limite=s.flores??180;
    for(let i=0;i<limite;i++){
      const a=rand()*Math.PI*2, rr=r*(.27+rand()*.59);
      const x=Math.cos(a)*rr, z=Math.sin(a)*rr;
      const f=p.malha(geo,folhas[i%3],x,.39,z);
      f.scale.set(.057,.12+rand()*.18,.039); f.rotation.z=(rand()-.5)*1.6;
      if(i%3===0){
        const y=.52+rand()*.15, flor=flores[Math.floor(rand()*flores.length)];
        const haste=p.malha(geo,folhas[i%3],x,y-.09,z);
        haste.scale.set(.012,.13,.012);
        const fase=rand()*Math.PI;
        for(let petala=0;petala<5;petala++){
          const angulo=fase+petala*Math.PI*2/5;
          const px=Math.cos(angulo), pz=Math.sin(angulo);
          const f=p.malha(geo,flor,x+.043*px,y,z+.043*pz);
          f.scale.set(.069,.016,.033);f.rotation.y=-angulo;
        }
      }
    }
    return p;
  },
  galeria_jardim_vertical(ctx,s) {
    const p=montagem();
    const t=textura('folhas-parede-galeria',384,128,(g,w,h)=>{
      const r=rng(103);
      g.fillStyle='#345132';g.fillRect(0,0,w,h);
      for(let i=0;i<1300;i++){
        g.fillStyle=['#456940','#365831','#4b7042','#547544','#2c452a'][i%5];
        g.beginPath();g.ellipse(r()*w,r()*h,2+r()*4,1+r()*3,r()*6.3,0,Math.PI*2);g.fill();
      }
    });
    p.caixa(s.largura??4.2,s.altura??1.8,.18,0,0,0,painel(t));
    return p;
  },
  galeria_marco(ctx,s) {
    const p=montagem(), a=cor('#a2bdc8'), b=cor('#52768b');
    p.malha(new THREE.CylinderGeometry(2.65,2.8,.24,32),a,0,.12,0);
    p.malha(new THREE.CylinderGeometry(2.2,2.28,.32,32),b,0,.38,0);
    const inclinacao=.29;
    const trilho=cor('#65839a'), degrau=cor('#829cab'), brilho=cor('#c3ced0');
    for(const x of [-.55,.55]){
      const corpo=p.caixa(.96,5.24,.31,x,2.86,-.28,trilho);
      corpo.rotation.x=-inclinacao;
      for(let i=0;i<26;i++){
        const y=.51+i*.178;
        const z=.59-(y-.51)*Math.tan(inclinacao);
        p.caixa(.91,.035,.20,x,y,z,degrau);
        p.caixa(.87,.012,.026,x,y+.018,z+.094,brilho);
      }
    }
    for(const x of [-1.11,-.065,.065,1.11]){
      const lateral=p.caixa(.08,5.11,.48,x,2.87,-.12,brilho);
      lateral.rotation.x=-inclinacao;
      const corrimao=p.caixa(.085,5.12,.077,x,2.94,.15,b);
      corrimao.rotation.x=-inclinacao;
    }
    for(const x of [-1.21,1.21]){
      p.caixa(.38,.95,.65,x,.71,.45,a);
      p.caixa(.29,.98,.018,x,.74,.785,brilho);
    }
    const baseFrontal=p.malha(new THREE.CylinderGeometry(1.05,1.12,.21,24),a,0,.105,1.8);
    baseFrontal.scale.z=.64;
    const suporte=p.malha(new THREE.CylinderGeometry(2,1.25,.9,28),a,0,5.52,-.68);
    const friso=p.malha(new THREE.TorusGeometry(1.65,.067,7,36),cor('#78a99d'),0,5.64,-.68);
    friso.rotation.x=Math.PI/2;
    suporte.scale.z=.85;
    const alturaCapsula=s.altura_capsula??10.3;
    const capsule=p.malha(new THREE.SphereGeometry(1.65,28,16),new THREE.MeshStandardMaterial({color:'#41a5aa',emissive:'#184b69',emissiveIntensity:.36,metalness:.23,roughness:.27}),0,alturaCapsula,0);
    capsule.scale.set(1,.91,.9);
    const vidroClaro=new THREE.MeshStandardMaterial({color:'#90c8cf',roughness:.28,
      metalness:.37,emissive:'#173f54',emissiveIntensity:.37});
    for(const giro of [0,Math.PI/2]){
      const nervura=p.malha(new THREE.TorusGeometry(1.59,.055,5,32,Math.PI),vidroClaro,0,alturaCapsula,0);
      nervura.rotation.y=giro;
    }
    const cintura=p.malha(new THREE.TorusGeometry(1.62,.045,6,32),b,0,alturaCapsula+.02,0);
    cintura.rotation.x=Math.PI/2;
    for (const y of [alturaCapsula-.65,alturaCapsula-.36]) p.malha(new THREE.CylinderGeometry(1.72,1.47,.22,28),a,0,y,0);
    return p;
  },
  galeria_ceu(ctx,s) {
    const p=montagem();
    const t=textura('ceu-galeria',4096,2048,(g,w,h)=>{
      const grad=g.createLinearGradient(0,0,0,h);
      grad.addColorStop(0,'#172e73');grad.addColorStop(.48,'#3b55a1');grad.addColorStop(1,'#8092c4');
      g.fillStyle=grad;g.fillRect(0,0,w,h);
      const r=rng(43);
      for(let i=0;i<180;i++){
        const x=r()*w,y=55+r()*(h-55),rx=95+r()*450,ry=12+r()*46;
        g.save();g.translate(x,y);g.rotate(.08);g.scale(rx,ry);
        const nuvem=g.createRadialGradient(0,0,0,0,0,1);
        nuvem.addColorStop(0,'rgba(161,181,229,.23)');nuvem.addColorStop(1,'rgba(161,181,229,0)');
        g.fillStyle=nuvem;g.fillRect(-1,-1,2,2);g.restore();
      }
      for(const [x,y,rx,ry,opacidade] of [
        [.75,.40,150,25,.23],[.755,.382,108,18,.24],[.762,.365,81,15,.2]
      ]){
        g.save();g.translate(x*w,y*h);g.rotate(-.7);g.scale(rx,ry);
        const faixa=g.createRadialGradient(0,0,0,0,0,1);
        faixa.addColorStop(0,`rgba(218,224,255,${opacidade})`);
        faixa.addColorStop(1,'rgba(218,224,255,0)');
        g.fillStyle=faixa;g.fillRect(-1,-1,2,2);g.restore();
      }
      for(let i=0;i<4200;i++){
        const x=r()*w,y=r()*h;
        g.fillStyle=`rgba(218,232,255,${.22+r()*.6})`;g.fillRect(x,y,i%13===0?2:1.2,1.2);
      }
    });
    p.malha(new THREE.SphereGeometry(135,44,26),new THREE.MeshBasicMaterial({map:t,side:THREE.BackSide,fog:false}),0,0,0);
    return p;
  }
};
