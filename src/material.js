import * as THREE from 'three';
import backArtURL from './assets/card-back-cloud-border-v1.png';
import talismanURL from './assets/zhentian-baofu-reference-v1.png';
import sealURL from './assets/灵宝印/lingbao-dafasi-edition-red-v1.png';

// Render the existing finite deck. DOM buttons retain focus and hit testing;
// neither the renderer nor its material texture can choose a new card ID.
const host=document.getElementById('experience');
const canvas=document.getElementById('matter');
let renderer,installTextures;
function basicMode(error){
  canvas.hidden=true;host.classList.remove('material-ready');
  document.getElementById('render-note').hidden=false;
  window.drawCardMaterial=null;
  window.materialState=()=>({ready:false,reason:String(error),backDesign:window.cardBackStudy});
}
try {
  renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
} catch(error) {
  basicMode(error);
}

if(renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));
  renderer.setClearColor(0,0);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.18;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(55,1,.3,40);
  const atmosphere=new THREE.Scene();
  atmosphere.background=new THREE.Color('#111c2b');
  // Broad, fixed reflection regions let a card enter and leave the light.
  // Paired side sources balance the whole view without making azimuth uniform.
  const lights=[
    {color:'#c5d5e5',intensity:5,w:3.6,h:6,pos:[0,3.2,10]},
    {color:'#ddceb0',intensity:3,w:3,h:8,pos:[-7.8,1.5,6]},
    {color:'#ddceb0',intensity:3,w:3,h:8,pos:[7.8,1.5,6]},
    {color:'#a4b8cf',intensity:1.2,w:8,h:5,pos:[0,6,-10]}
  ];
  for(const l of lights){
    const panel=new THREE.Mesh(new THREE.PlaneGeometry(l.w,l.h),new THREE.MeshBasicMaterial({color:new THREE.Color(l.color).multiplyScalar(l.intensity),side:THREE.DoubleSide}));
    panel.position.set(...l.pos);panel.lookAt(0,0,0);atmosphere.add(panel);
  }
  const pmrem=new THREE.PMREMGenerator(renderer);
  const environment=pmrem.fromScene(atmosphere,.09,.1,100);
  scene.environment=environment.texture;scene.environmentIntensity=.7;
  atmosphere.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});pmrem.dispose();
  scene.add(new THREE.HemisphereLight('#c5d5e1','#29303c',.8));
  const key=new THREE.DirectionalLight('#d0deea',1.2);key.position.set(0,6,10);scene.add(key);


  function outline(w,h,r){
    const s=new THREE.Shape(),x=-w/2,y=-h/2;
    s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);
    s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);
    s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;
  }
  const w=.78,h=1.32,thickness=.015;
  const bodyGeometry=new THREE.ExtrudeGeometry(outline(w-.008,h-.008,.022),{depth:thickness,steps:1,bevelEnabled:true,bevelSegments:2,bevelSize:.004,bevelThickness:.003,curveSegments:6});
  bodyGeometry.translate(0,0,-thickness/2);
  const faceGeometry=new THREE.ShapeGeometry(outline(w-.015,h-.015,.024),8);
  // ShapeGeometry UVs use world positions: remap to the entire card surface.
  const uv=faceGeometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)+w/2)/w,(uv.getY(i)+h/2)/h);
  const grainCanvas=document.createElement('canvas');grainCanvas.width=grainCanvas.height=256;
  const g=grainCanvas.getContext('2d'),pixels=g.createImageData(256,256);
  let seed=87231;
  const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<pixels.data.length;i+=4){
    const n=124+Math.floor(random()*28);
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=n;pixels.data[i+3]=255;
  }
  g.putImageData(pixels,0,0);
  const grain=new THREE.CanvasTexture(grainCanvas);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.repeat.set(2,3);
  grain.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  let backTexture,metalMask;
  const baseBack=new THREE.MeshPhysicalMaterial({color:'#ffffff',metalness:1,roughness:.48,clearcoat:.35,clearcoatRoughness:.36,bumpMap:grain,bumpScale:.0015,envMapIntensity:.8});
  const baseEdge=new THREE.MeshStandardMaterial({color:'#b6a37a',metalness:.78,roughness:.4,envMapIntensity:.9});
  const decks=new Map(),axis=new THREE.Vector3(0,1,0),rot=new THREE.Quaternion();
  const right=new THREE.Vector3(),up=new THREE.Vector3(),normal=new THREE.Vector3(),basis=new THREE.Matrix4();
  let size={w:0,h:0},lastSnapshot=null,failed=false,frameSignature='',renderCount=0,frontTextureId=null;

  function numberTexture(id){
    const c=document.createElement('canvas');c.width=1024;c.height=1728;
    const x=c.getContext('2d');x.fillStyle='#26383e';x.fillRect(0,0,c.width,c.height);
    const paper=x.createLinearGradient(0,0,c.width,c.height);
    paper.addColorStop(0,'#ded6c3');paper.addColorStop(.55,'#d7cfbc');paper.addColorStop(1,'#c5bca7');
    x.fillStyle=paper;x.fillRect(15,15,994,1698);
    // Restrained fibres and printing rules; no invented seal or religious mark.
    x.fillStyle='#62533d06';
    for(let i=0;i<15000;i++)x.fillRect(18+random()*988,18+random()*1692,1,2+random()*5);
    x.strokeStyle='#8a7857';x.lineWidth=2;x.strokeRect(40,42,944,1644);
    x.strokeStyle='#8a78574d';x.lineWidth=1.3;x.strokeRect(52,54,920,1620);
    x.strokeStyle='#8a7857';x.lineWidth=2;
    for(const [cx,cy,sx,sy] of [[68,70,1,1],[956,70,-1,1],[68,1658,1,-1],[956,1658,-1,-1]]){
      x.beginPath();x.moveTo(cx+sx*44,cy);x.lineTo(cx,cy);x.lineTo(cx,cy+sy*44);x.stroke();
    }
    const lot=window.OracleContent.lots.find(l=>l.id===id);
    x.textAlign='center';x.fillStyle='#5b5a4b';x.font='38px "Songti SC",serif';
    x.fillText('玄天上帝感應靈籤',512,172);
    if(lot){
      x.font='44px "Songti SC",serif';x.fillText('第'+lot.number+'籤 · '+lot.rank,512,300);
      x.font='84px "Songti SC",serif';x.fillStyle='#26373c';x.fillText(lot.title,512,425);
      x.strokeStyle='#8a78576b';x.beginPath();x.moveTo(390,488);x.lineTo(634,488);x.stroke();
      x.font='68px "Songti SC",serif';
      lot.fields.聖意.lines.forEach((line,col)=>[...line].forEach((char,row)=>x.fillText(char,752-col*160,650+row*105)));
    }
    x.strokeStyle='#8a7857';x.beginPath();x.moveTo(484,1450);x.lineTo(540,1450);x.stroke();
    x.font='36px "Songti SC",serif';x.fillStyle='#6a6552';x.fillText('聖  意',512,1544);
    const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return texture;
  }
  const blankFront=numberTexture(0);
  function createCard(id){
    const group=new THREE.Group(),back=baseBack.clone(),edge=baseEdge.clone();
    const front=new THREE.MeshPhysicalMaterial({color:'#ffffff',map:blankFront,roughness:.9,metalness:0,clearcoat:.08,clearcoatRoughness:.9,envMapIntensity:.65});
    const materials=[back,edge,front];
    const originalColors=materials.map(m=>m.color.clone());
    const body=new THREE.Mesh(bodyGeometry,edge);group.add(body);
    const backFace=new THREE.Mesh(faceGeometry,back);backFace.position.z=thickness/2+.005;group.add(backFace);
    // The printed rules live in the shared artwork, with the body bevel remaining physical.
    back.map=backTexture;back.metalnessMap=metalMask;
    const face=new THREE.Mesh(faceGeometry,front);face.rotation.y=Math.PI;face.position.z=-thickness/2-.0031;group.add(face);
    group.visible=false;scene.add(group);
    const item={id,group,back,edge,front,materials,originalColors,texture:false,opacity:1};decks.set(id,item);return item;
  }
  function render(){
    if(failed)return;
    const state=window.studyState?.(true);
    if(!state||!state.cards[0]?.position)return;
    const width=host.clientWidth,height=host.clientHeight;
    if(size.w!==width||size.h!==height){size={w:width,h:height};renderer.setSize(width,height,false);camera.aspect=width/height;camera.fov=state.fieldOfView||55;camera.updateProjectionMatrix();}
    lastSnapshot=state;
    const signature=JSON.stringify([width,height,state.view,state.cards.map(p=>[p.id,...p.position,...p.right,...p.up,p.hover,p.flip,p.opacity].map(n=>Math.round(n*1e5)/1e5))]);
    if(signature===frameSignature)return;
    frameSignature=signature;
    // Keep only the current high-resolution front, including across new draws.
    if(state.selectedId!==frontTextureId){
      const previous=decks.get(frontTextureId);
      if(previous?.texture){previous.front.map.dispose();previous.front.map=blankFront;previous.texture=false;}
      frontTextureId=state.selectedId;
    }
    const cam=window.FirstPersonSpace.camera(state.view.yawDegrees*Math.PI/180,state.view.pitchDegrees*Math.PI/180,state.view.eye);
    camera.position.set(cam.eye[0],cam.eye[1],-cam.eye[2]);
    camera.up.set(cam.up[0],cam.up[1],-cam.up[2]);
    camera.lookAt(camera.position.x+cam.forward[0],camera.position.y+cam.forward[1],camera.position.z-cam.forward[2]);
    for(const p of state.cards){
      const card=decks.get(p.id)||createCard(p.id);card.group.visible=p.visible&&p.opacity>.003;
      if(!card.group.visible)continue;
      card.group.position.set(p.position[0],p.position[1],-p.position[2]);
      right.set(p.right[0],p.right[1],-p.right[2]);up.set(p.up[0],p.up[1],-p.up[2]);normal.crossVectors(right,up);
      basis.makeBasis(right,up,normal);card.group.quaternion.setFromRotationMatrix(basis);
      rot.setFromAxisAngle(axis,(p.flip||0)*Math.PI);card.group.quaternion.multiply(rot);
      if(state.selectedId===p.id&&!card.texture){card.front.map=numberTexture(p.id);card.front.color.set('#ffffff');card.originalColors[2].set('#ffffff');card.texture=true;}
      const opacity=p.opacity;
      const fading=Math.abs(opacity-card.opacity)>.001;
      if(fading){
        card.edge.color.copy(card.originalColors[1]).multiplyScalar(Math.pow(opacity,1.25));
        card.edge.envMapIntensity=.9*opacity;
        card.front.color.copy(card.originalColors[2]).multiplyScalar(Math.pow(opacity,1.25));
        card.front.envMapIntensity=opacity;
        card.opacity=opacity;
      }
      if(fading||card.compact!==state.compactLayout){
        // The portrait arc sees almost entirely the brightest patch of sky.
        // Keep the metal reflective but temper the broad white lacquer sheen.
        card.compact=state.compactLayout;
        if(card.compact)card.back.color.setRGB(.96,.87,.76);
        else card.back.color.copy(card.originalColors[0]);
        card.back.color.multiplyScalar(Math.pow(opacity,1.25));
        card.back.specularIntensity=(card.compact ? .24 : 1)*opacity;
        card.back.clearcoat=(card.compact ? .12 : .35)*opacity;
        card.back.roughness=card.compact ? .46 : .48;
        card.back.clearcoatRoughness=card.compact ? .29 : .36;
        card.back.envMapIntensity=(card.compact ? .42 : .8)*opacity;
        card.edge.roughness=card.compact ? .35 : .4;
      }
      card.back.emissive.set(opacity<.999?'#1d2d3c':'#42647a');card.back.emissiveIntensity=opacity<.999?.14*(1-opacity):(p.hover||0)*.12;
    }
    renderer.render(scene,camera);renderCount++;
    if(!host.classList.contains('material-ready'))host.classList.add('material-ready');
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();failed=true;basicMode('WebGL context lost');
  });
  function projectedBounds(group){
    group.updateWorldMatrix(true,false);
    const points=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([x,y])=>new THREE.Vector3(x,y,0).applyMatrix4(group.matrixWorld).project(camera));
    const xs=points.map(p=>(p.x+1)*size.w/2),ys=points.map(p=>(1-p.y)*size.h/2);
    return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
  }
  window.materialState=()=>({ready:!failed&&renderCount>0,three:THREE.REVISION,renderer:'WebGL2',cards:decks.size,visible:[...decks.values()].filter(c=>c.group.visible).length,
    renderCount,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textureCount:renderer.info.memory.textures,
    lighting:lastSnapshot?.compactLayout?'compact-lacquer-v1':'fixed-soft-key-and-paired-reflections-v2',frontDesign:'paper-and-vertical-poem-v2',backDesign:window.cardBackStudy,pixelRatio:renderer.getPixelRatio(),selectedId:lastSnapshot?.selectedId,phase:lastSnapshot?.phase,
    models:[...decks.values()].filter(c=>c.group.visible).map(c=>({id:c.id,position:c.group.position.toArray(),quaternion:c.group.quaternion.toArray(),opacity:c.opacity,bounds:projectedBounds(c.group)}))});
  installTextures=(c,ctx)=>{
    if(failed)return;
    backTexture=new THREE.CanvasTexture(c);backTexture.colorSpace=THREE.SRGBColorSpace;
    backTexture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const mask=document.createElement('canvas');mask.width=c.width;mask.height=c.height;
    const m=mask.getContext('2d'),pixels=ctx.getImageData(0,0,c.width,c.height);
    for(let i=0;i<pixels.data.length;i+=4){
      const isRed=pixels.data[i]>pixels.data[i+1]*1.7&&pixels.data[i]>65;
      const isGold=!isRed&&pixels.data[i]>pixels.data[i+2]*1.25&&pixels.data[i]>65;
      const value=isGold?210:24;
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value;pixels.data[i+3]=255;
    }
    m.putImageData(pixels,0,0);metalMask=new THREE.CanvasTexture(mask);
    window.drawCardMaterial=render;
    render();
  };
}

// The basic and three-dimensional backs use one composition, even on a cold start
// without a WebGL context.
async function prepareArtwork(){
  const artwork=new Image(),talisman=new Image(),seal=new Image();artwork.src=backArtURL;talisman.src=talismanURL;seal.src=sealURL;
  await Promise.all([artwork.decode(),talisman.decode(),seal.decode()]);
  const c=document.createElement('canvas');c.width=1024;c.height=1728;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(artwork,0,0,c.width,c.height);
  // User-approved provisional motif, prepared from their first card photograph.
  // Keep the motif's source aspect ratio. The separate seal follows the edition scan.
  const motifHeight=1344,motifWidth=motifHeight*talisman.naturalWidth/talisman.naturalHeight;
  ctx.drawImage(talisman,(c.width-motifWidth)/2,(c.height-motifHeight)/2,motifWidth,motifHeight);
  // The reference card nests its seal BETWEEN the two upper strokes, below
  // their tips and above the paired coils. Anchor to that opening, not the border.
  const sealHeight=168,sealY=302,sealWidth=sealHeight*seal.naturalWidth/seal.naturalHeight;
  ctx.drawImage(seal,(c.width-sealWidth)/2,sealY,sealWidth,sealHeight);
  host.style.setProperty('--card-back-art','url("'+c.toDataURL()+'")');
  window.cardBackStudy={version:'zhentian-lingbao-edition-v3',central:'镇天宝符',kind:'provisional-talisman-study',formalTalisman:false,provisionalTalisman:true,source:'user-card-photo-01',generatedScope:'decorative border, lacquer grain, and reference-based glyph extraction',motifLoaded:talisman.naturalWidth>0,seal:{loaded:seal.naturalWidth===232&&seal.naturalHeight===222,source:'三家本道藏3:1060',height:sealHeight,width:sealWidth,y:sealY,anchor:'inside-upper-strokes',metalness:24/255}};
  installTextures?.(c,ctx);
}
prepareArtwork().catch(basicMode);
