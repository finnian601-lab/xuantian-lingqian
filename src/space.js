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
  // Interpolate projected travel, so the return from the near plane decelerates
  // into the reading header without a jump in apparent size.
  function portraitReveal(start,end,cam,w,h,progress){
    const near=readPose(cam,w,h,{x:w*.5,y:h*.49,height:Math.min(h*.57,w*1.19,480)});
    const outgoing=progress>.66;
    const from=outgoing?near:start,to=outgoing?end:near;
    const u=C.clamp(outgoing?(progress-.66)/.34:progress/.54,0,1);
    const t=u*u*(3-2*u);
    const depth=p=>dot(p.position.map((v,i)=>v-cam.eye[i]),cam.forward);
    const a=depth(from),b=depth(to);
    const pose=blend(from,to,t*a/(b*(1-t)+a*t));
    pose.position[1]+=Math.sin(Math.PI*t)*(outgoing?.06:.12);
    return pose;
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
  window.FirstPersonSpace={settings,fieldOfView,focal,skyVector,camera,project,ringPose,readPose,blend,portraitReveal,renderPose};
})();
