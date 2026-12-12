(() => {
  'use strict';
  const C=window.SkyCore, unit=100;
  const settings=Object.freeze({radius:8,ringHeight:-.55,cardWidth:.78,cardHeight:1.32,verticalFov:55});
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const scale=(a,s)=>a.map(v=>v*s);
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const dot=C.dot;
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const normalize=a=>scale(a,1/Math.hypot(...a));
  const compactViewport=matchMedia('(max-width:700px),(max-height:500px) and (max-width:1000px)');
  const fieldOfView=()=>compactViewport.matches?45:settings.verticalFov;
  const focal=h=>h*.5/Math.tan(fieldOfView()*C.RAD*.5);
  const origin=C.camera(205,62);
  function skyVector(v){return [-dot(v,origin.east),dot(v,origin.north),dot(v,origin.forward)];}
  function camera(yaw,pitch,eye=[0,0,0]){
    return {eye,right:[Math.cos(yaw),0,-Math.sin(yaw)],
      up:[-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch)],
      forward:[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)]};
  }
  function project(v,cam,w,h,f=focal(h)){
    const z=dot(v,cam.forward);if(z<=.001)return null;
    return {x:w*.5+f*dot(v,cam.right)/z,y:h*.5-f*dot(v,cam.up)/z,z};
  }
  function ringPose(index,count,angle,compact=false){
    const theta=angle+index*C.TAU/count,radius=settings.radius;
    return {position:[Math.sin(theta)*radius,compact?-.35:settings.ringHeight,Math.cos(theta)*radius],
      right:[Math.cos(theta),0,-Math.sin(theta)],up:[0,1,0],opacity:1,theta};
  }
  function readPose(cam,w,h,anchor=null){
    const cardHeight=anchor?anchor.height:Math.min(h*.50,w*.34,490);
    const distance=focal(h)*settings.cardHeight/cardHeight;
    const x=((anchor?.x??w*.30)-w*.5)*distance/focal(h),y=-((anchor?.y??h*.51)-h*.5)*distance/focal(h);
    const p=add(add(scale(cam.right,x),scale(cam.up,y)),scale(cam.forward,distance));
    return {position:add(p,cam.eye||[0,0,0]),right:[...cam.right],up:[...cam.up],opacity:1,theta:0};
  }
  function blend(a,b,t){
    const right=normalize(mix(a.right,b.right,t));
    const up0=mix(a.up,b.up,t),up=normalize(add(up0,scale(right,-dot(up0,right))));
    return {position:mix(a.position,b.position,t),right,up,opacity:a.opacity+(b.opacity-a.opacity)*t,theta:0};
  }
  // Interpolate the projected centre and scale, accounting for perspective.
  function travel(from,to,cam,t,arc=0){
    const depth=p=>dot(p.position.map((v,i)=>v-cam.eye[i]),cam.forward);
    const a=depth(from),b=depth(to);
    const pose=blend(from,to,t*a/(b*(1-t)+a*t));
    pose.position[1]+=Math.sin(Math.PI*t)*arc;
    return pose;
  }
  // Pull in only the visible arc and a few edge layers. A pair of parallel
  // packets changes depth order while separated, then interleaves in waves.
  function shufflePose(poseFor,centreSlot,offset,half,t,w,h){
    const smooth=(a,b)=>{
      const u=C.clamp((t-a)/(b-a),0,1);
      return u*u*(3-2*u);
    };
    const gather=smooth(0,.26)*(1-smooth(.74,1));
    // Trace each final slot back to its packet, so one ordered fan comes
    // in from the old ring and a single, reversed fan opens at the end.
    const woven=half-offset,side=woven%2?-1:1;
    const initial=side<0?(woven-1)/2:half+woven/2;
    const ring=poseFor(centreSlot+(t<.5?initial-half:offset));
    const layer=initial+(woven-initial)*smooth(.43,.51);
    const lag=.10*(1-woven/(2*half));
    const split=smooth(.26,.43)*(1-smooth(.50+lag,.64+lag));
    const yaw=gather*(.3-.63*smooth(.26,.69)),pitch=.12+gather*.2;
    const roll=side*split*.125;
    const near=Math.max(4.7,2.57*focal(h)/w);
    // Collapse the azimuth, so outside cards keep moving on the original
    // arc. Establish physical clearance before neighbouring edges overlap.
    const depth=settings.radius+(near-settings.radius)*gather;
    const angle=Math.atan2(ring.position[0],ring.position[2]),arc=angle*(1-gather);
    const turn=Math.atan2(-ring.right[2],ring.right[0])-angle;
    const face=yaw+arc+turn*Math.pow(1-gather,8);
    const faceRight=[Math.cos(face),0,-Math.sin(face)];
    const faceUp=[Math.sin(face)*Math.sin(pitch),Math.cos(pitch),Math.cos(face)*Math.sin(pitch)];
    const normal=cross(faceRight,faceUp);
    const y=ring.position[1]*(1-gather)-.12*gather+.11*Math.sin(Math.PI*gather);
    const centre=[depth*(Math.sin(yaw+arc)-Math.sin(yaw)),y,depth*(1+Math.cos(yaw+arc)-Math.cos(yaw))];
    const gap=Math.max(.04,.32/half)*smooth(0,.09)*(1-smooth(.91,1));
    return {
      position:add(add(centre,scale(normal,(layer-half)*gap)),scale(add(scale(faceRight,.56),scale(faceUp,-.16)),side*split)),
      right:add(scale(faceRight,Math.cos(roll)),scale(faceUp,Math.sin(roll))),
      up:add(scale(faceUp,Math.cos(roll)),scale(faceRight,-Math.sin(roll))),
      opacity:1,layerZ:Math.round(1450-10*layer)
    };
  }
  function renderPose(p,cam,w,h){
    const f=focal(h),pos=p.position.map((v,i)=>v-(cam.eye?.[i]||0));
    const depth=dot(pos,cam.forward),point=project(pos,cam,w,h,f);
    // Project each 3D plane with the shared camera. Baking projection into the
    // matrix also avoids WebKit snapshot flattening of ancestor perspective.
    const basis=v=>[dot(v,cam.right),dot(v,cam.up),dot(v,cam.forward)];
    const right=basis(p.right),down=basis(scale(p.up,-1)),normal=basis(scale(cross(p.right,p.up),-1));
    const safeDepth=Math.abs(depth)>.001?depth:.001;
    const k=f/(safeDepth*unit),perspective=1/(safeDepth*unit);
    const m=[k*right[0],-k*right[1],0,perspective*right[2],
      k*down[0],-k*down[1],0,perspective*down[2],
      k*normal[0],-k*normal[1],1,perspective*normal[2],
      f*dot(pos,cam.right)/safeDepth,-f*dot(pos,cam.up)/safeDepth,0,1];
    const margin=250;
    const visible=depth>.5&&!!point&&point.x>-margin&&point.x<w+margin&&point.y>-margin&&point.y<h+margin;
    return {x:point?.x??-20000,y:point?.y??-20000,depth,visible,projectedHeight:depth>.5?f*settings.cardHeight/depth:0,
      transform:'matrix3d('+m.join(',')+')'};
  }
  window.FirstPersonSpace={settings,fieldOfView,focal,skyVector,camera,project,ringPose,readPose,blend,travel,shufflePose,renderPose};
})();
