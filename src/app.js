(() => {
  'use strict';
  const C=window.SkyCore,S=window.FirstPersonSpace,data=window.STAR_CATALOG,book=window.OracleContent;
  const $=id=>document.getElementById(id),scene=$('experience'),canvas=$('sky'),ctx=canvas.getContext('2d');
  const deck=$('cards'),read=$('reading'),hint=$('hint'),dialog=$('source-dialog'),categoryDialog=$('category-dialog'),preparation=$('preparation');
  const support=window.OracleReadingSupport,categoryDescriptions=Object.fromEntries(support.categories.map(c=>[c.label,c.text]));
  const attunement=$('attunement'),focusGuide=$('focus-guide');let preparationMode='contemplating';
  const compactQuery=matchMedia('(max-width:700px),(max-height:500px) and (max-width:1000px)');
  let compact=compactQuery.matches,touchInput=matchMedia('(hover:none) and (pointer:coarse)').matches,readAnchor=null;
  const touches=new Set();let touchBlocked=false;
  const reducedQuery=matchMedia('(prefers-reduced-motion: reduce)');let reduced=reducedQuery.matches;
  reducedQuery.addEventListener('change',e=>{reduced=e.matches;stopMotion();});
  const stars=data.stars.map(s=>({id:s[0],ra:s[1],dec:s[2],mag:s[3],bv:s[4],v:S.skyVector(C.vector(s[1],s[2]))}));
  const byId=new Map(stars.map(s=>[s.id,s])),dipper=[54061,53910,58001,59774,62956,65378,67301];
  // Centre the existing reference on the actual seven catalogue directions.
  const dipperRays=dipper.map(id=>byId.get(id).v);
  const midAngle=values=>(Math.min(...values)+Math.max(...values))/(2*C.RAD);
  const dipperCentre={ra:midAngle(dipperRays.map(([x,,z])=>Math.atan2(x,z))),
    dec:midAngle(dipperRays.map(([,y])=>Math.asin(y)))};
  let skyLift=0,skyFlight=null,deckView=null,dipperAway=false,dipperTargets=[];
  let lineLevel=0,guideAt=0,trace=0;
  const pool=book.lots.map(l=>l.id),lots=new Map(book.lots.map(l=>[l.id,l]));
  const choice={phase:'preparing',selected:null,selections:0};
  let cards=[],order=[],width=0,height=0,dpr=1,angle=0,velocity=0,pointer=null,hovered=null;
  let edgeTarget=0,edgeVelocity=0,eye=[0,0,0],eyeTarget=[0,0,0],prayerReview=false,readingTopic=null;
  let view={ra:0,dec:0},skyMode=false,showDipper=false,projected=[];
  let readingScroll=$('reading-scroll'),readingVisit=0,staticFrame=false,pendingTopicRestore=false;
  let animationStart=0,selectedIndex=null,liftPose=null,lastTime=performance.now(),frames=[],drawDirty=true;
  const inspect=$('inspect-card'),lotView=$('lot-view'),nextLot=$('lot-continue');
  let firstView=false,fullAnchor=null,returnTo=null,movingLot=null,lotScale=0,hand=null;
  const storageKey='xuantian-last-session-v1';let storageAvailable=true,restored=false;
  const secureRandom=()=>{const n=new Uint32Array(1);crypto.getRandomValues(n);return n[0]/4294967296;};
  const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,mix=(a,b,t)=>a+(b-a)*t;
  const announce=text=>$('accessible-status').textContent=text;
  const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const modalOpen=()=>dialog.open||categoryDialog.open;
  const browsing=()=>choice.phase==='browsing'&&!prayerReview&&!modalOpen();
  function stopMotion(){velocity=0;coasting=false;edgeTarget=0;edgeVelocity=0;hovered=null;eyeTarget=[0,0,0];scene.classList.remove('edge-left','edge-right');}
  function storageFail(){
    storageAvailable=false;
    $('storage-note').textContent='此瀏覽器無法保留本籤，重新整理前請記下籤號。';
    placeStorageNote();
  }
  function placeStorageNote(){
    const note=$('storage-note'),ending=choice.phase==='ended',viewing=choice.phase==='viewing'&&!returnTo;
    note.hidden=storageAvailable||(!ending&&!viewing&&choice.phase!=='reading');
    const parent=ending?$('ending'):viewing?lotView:read;
    const actions=viewing?nextLot:parent.querySelector(ending?'.ending-actions':'.reading-actions');
    if(note.parentElement!==parent)parent.insertBefore(note,actions);
    if(!storageAvailable&&viewing)measureLot();
  }
  function persist(){
    if(choice.selected===null)return;
    // A temporary inspection resumes at its origin on reload, even if interrupted.
    let savedPhase=choice.phase;
    if(savedPhase==='viewing')savedPhase=returnTo||(movingLot?.out?'reading':'viewing');
    if(savedPhase==='revealing')savedPhase=firstView?'viewing':'reading';
    try{sessionStorage.setItem(storageKey,JSON.stringify({version:book.version,deckId:book.deckId,order,selected:choice.selected,readingTopic,angle,view,phase:savedPhase}));}
    catch{storageFail();}
  }
  function phase(value){
    choice.phase=value;staticFrame=false;
    read.inert=value!=='reading';
    $('ending').inert=value!=='ended';
    inspect.hidden=value!=='reading'&&value!=='ended';
    lotView.inert=value!=='viewing';
    deck.inert=value!=='browsing'||prayerReview;
    placeStorageNote();
    if(value!=='revealing')scene.classList.remove('reading-arriving');
    ['preparing','entering','browsing','shuffling','revealing','viewing','reading','ended'].forEach(s=>scene.classList.toggle(s,s===value));
    const active=value==='browsing'&&!prayerReview;
    const busy=value==='shuffling';
    $('sky-mode').hidden=$('preparation-open').hidden=!active&&!busy;
    $('sky-mode').disabled=$('preparation-open').disabled=busy;
    $('reshuffle').hidden=(!active&&!busy)||skyMode;
    $('reshuffle').setAttribute('aria-disabled',String(busy));
    $('reshuffle').textContent=busy?'正在洗牌':'重新洗牌';
    hint.style.opacity=busy?'0':'';
    cards.forEach(c=>{c.el.disabled=!active;});
    syncTabStop();
    if(!active)stopMotion();
    updateHint();
  }
  function updateHint(){
    if(choice.phase==='shuffling')return;
    const touch=touchInput||compact;
    hint.textContent=browsing()?(skyMode?(touch?'滑動環顧':'拖動環顧'):(touch?'左右撥動瀏覽 · 輕點選取':'移向左右兩側瀏覽 · 回到中間停穩 · 點擊選取')):'';
    $('sky-mode').textContent=skyMode?'回到牌前':'觀星';
  }
  // The scroller must be laid out. WebKit ignores scrollTop while an ancestor is hidden.
  function rewind(el){
    el.scrollTo({top:0,left:0,behavior:'instant'});
  }
  // WebKit can restore an old offset on focus, even after resetting a hidden box.
  // Keep its contents and replace only the scroll box at a fresh reading start.
  function freshScroller(previous){
    const box=previous.cloneNode(false);
    box.append(...previous.childNodes);previous.replaceWith(box);
    return box;
  }
  function openReference(el){
    stopMotion();
    el.querySelectorAll('details[open]').forEach(detail=>detail.open=false);
    el.showModal();rewind(el);
  }
  function renderRitual(){
    const phrase=s=>'<span class="ritual-phrase">'+esc(s)+'</span>';
    function recitation(r){
      if(r.id==='prayer'){
        // Each invocation is read together, even on narrow screens.
        const [names,...rest]=r.text.split('。');
        return '<span class="invocations">'+(names+'。').match(/[^，。]+[，。]/g).map(s=>'<span>'+esc(s)+'</span>').join('')+'</span>'+esc(rest.join('。'));
      }
      return r.text.match(/[^。]+。/g).map(line=>{
        if(r.id!=='baogao'||!line.includes('金闕化身'))return phrase(line);
        const cut=line.lastIndexOf('，')+1;
        return '<span class="last-invocation">'+phrase(line.slice(0,cut))+phrase(line.slice(cut))+'</span>';
      }).join('');
    }
    $('ritual-text').innerHTML=book.ritual.map((r,i)=>'<section class="ritual-section"><h3>'+esc(i===0?'玄天上帝寶誥':r.title)+'</h3>'+(r.preface?'<p class="ritual-preface">'+esc(r.preface)+'</p>':'')+'<p>'+recitation(r)+'</p></section>').join('');
  }
  function showPreparation(mode,focus=true){
    preparationMode=mode;const ritual=mode==='ritual';
    // Both starting a prayer and opening it from the deck begin at the first verse.
    // Closing a reference dialog never re-enters this path, so it keeps the reader's place.
    if(ritual)freshScroller($('ritual-text'));
    scene.dataset.preparation=mode;attunement.hidden=false;attunement.inert=false;preparation.hidden=false;
    preparation.inert=!ritual;preparation.setAttribute('aria-hidden',String(!ritual));
    focusGuide.inert=ritual;focusGuide.setAttribute('aria-hidden',String(ritual));
    if(focus){
      const target=ritual?$('ritual-text'):$('ritual-start');
      // Allow visibility and inert changes to settle before transferring focus.
      requestAnimationFrame(()=>{
        if(target.isConnected&&preparationMode===mode&&(choice.phase==='preparing'||prayerReview)&&!modalOpen())target.focus({preventScroll:true});
      });
    }
  }
  function openRitual(){
    if(choice.phase!=='preparing'&&!prayerReview)return;
    stopMotion();showPreparation('ritual');announce('依次祝诵四段正文，可随时回看宝像，自行掌握节奏。');
  }
  function contemplate(){
    if(choice.phase!=='preparing'&&!prayerReview)return;
    stopMotion();showPreparation('contemplating');announce('回到宝像，可安静存思，再从宝诰开始祝祷。');
  }
  function hidePreparation(){
    attunement.hidden=true;attunement.inert=true;preparation.hidden=true;preparation.inert=true;
    preparation.setAttribute('aria-hidden','true');scene.dataset.preparation='none';
  }
  const step=C.TAU/pool.length;
  // Fit recent finger travel, not just the final pair of events. A tiny lift-off
  // wobble shouldn't stop a sweep; a deliberate reversal starts a new stroke.
  const coastDrag=4.6;
  let coasting=false;
  function trackTouch(p,x,t){
    const samples=p.samples;
    samples.push({x,t});
    while(samples.length>2&&samples[0].t<t-120)samples.shift();
    let direction=0,extreme=x;
    for(let i=samples.length-2;i>=0;i--){
      const prev=samples[i].x;
      if(!direction&&Math.abs(prev-x)>5)direction=Math.sign(x-prev);
      if((prev-extreme)*direction>5){samples.splice(0,i+1);break;}
      if((prev-extreme)*direction<0)extreme=prev;
    }
    const first=samples[0],duration=Math.max(t-first.t,8);
    let sumT=0,sumX=0,sumTT=0,sumTX=0;
    for(const s of samples){
      const dt=s.t-first.t,dx=s.x-first.x;
      sumT+=dt;sumX+=dx;sumTT+=dt*dt;sumTX+=dt*dx;
    }
    const n=samples.length,variance=n*sumTT-sumT*sumT;
    const speed=duration>8&&variance>0?(n*sumTX-sumT*sumX)/variance:(x-first.x)/duration;
    // Slow placement comes to rest. Bound high speeds in units of the visible
    // arc, so one landscape sweep isn't capped at the portrait card count.
    const focal=S.focal(height),limit=C.clamp(width*1.2/focal,3.6*step,12*step)*coastDrag;
    const ramp=C.clamp((Math.abs(speed)-.15)/.14,0,1);
    return limit*Math.tanh(1000*speed/(focal*limit))*ramp;
  }
  // The ring is a single keyboard stop. Its active card follows the camera.
  function nearestSlot(){
    const index=Math.round((view.ra*C.RAD-angle)/step);
    return (index%pool.length+pool.length)%pool.length;
  }
  let tabCard=null;
  function syncTabStop(){
    const next=browsing()&&!skyMode?cards[nearestSlot()]:null;
    if(next===tabCard)return;
    if(tabCard)tabCard.el.tabIndex=-1;
    tabCard=next;
    if(next)next.el.tabIndex=0;
  }
  function keyboardMove(delta){
    const index=(nearestSlot()+delta+cards.length)%cards.length;
    stopMotion();angle=view.ra*C.RAD-index*step;
    const card=cards[index];
    // A fast key repeat may reach a previously culled plane before the next frame.
    applyPose(card,poseFor(index));syncTabStop();
    card.el.focus({preventScroll:true});hovered=index;
  }
  function buildDeck(ids){
    order=[...ids];deck.replaceChildren();
    cards=order.map((id,index)=>{
      const lot=lots.get(id),el=document.createElement('button');el.type='button';el.tabIndex=-1;el.className='oracle-card';el.dataset.cardId=id;el.dataset.slot=index;
      el.setAttribute('aria-label','选择一张牌，位置 '+(index+1));
      el.innerHTML='<span class="card-turn"><span class="card-back" aria-hidden="true"></span><span class="card-front" aria-hidden="true"><span class="front-heading">第'+esc(lot.number)+'籤 · '+esc(lot.rank)+'</span><strong class="front-title">'+esc(lot.title)+'</strong><span class="front-poem">'+lot.fields.聖意.lines.map(line=>'<span>'+esc(line)+'</span>').join('')+'</span><small>玄天上帝感應靈籤</small></span></span>';
      el.addEventListener('pointerenter',()=>{if(browsing()&&!pointer&&!skyMode)hovered=index;});
      el.addEventListener('pointerleave',()=>{if(hovered===index)hovered=null;});
      el.addEventListener('focus',()=>{if(browsing()&&!pointer){stopMotion();angle=view.ra*C.RAD-index*step;hovered=index;syncTabStop();}});
      el.addEventListener('click',e=>{if(e.detail===0&&!skyMode)select(index);});
      deck.append(el);return {el,id,index,hover:0,pose:null};
    });
  }
  function shuffleDeck(){
    if(!browsing()||skyMode||touchBlocked)return;
    clearPointer();
    // Deal one new permutation, keeping the actual position of the ring.
    // All backs match. No animation callback can change the order again.
    buildDeck(C.shuffle(pool,secureRandom));
    phase('shuffling');animationStart=performance.now();
    announce('正在洗牌。');
  }
  function skipShuffleMotion(){
    if(choice.phase==='shuffling')animationStart=-Infinity;
  }
  document.addEventListener('visibilitychange',skipShuffleMotion);
  reducedQuery.addEventListener('change',skipShuffleMotion);
  function endShuffle(){
    phase('browsing');
    announce('洗牌已畢，可繼續選牌。');
  }
  $('reshuffle').addEventListener('keydown',e=>{
    if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();
  });
  function begin(){
    if(prayerReview){prayerReview=false;hidePreparation();scene.classList.remove('reviewing-prayer');$('begin').textContent='展牌選取';phase('browsing');hint.focus({preventScroll:true});return;}
    if(choice.phase!=='preparing'||preparationMode!=='ritual')return;
    stopMotion();preparation.inert=true;attunement.inert=true;phase('entering');animationStart=performance.now();announce('牌列正在展开。');
  }
  function renderReading(){
    const lot=lots.get(choice.selected);$('reading-number').textContent='第'+lot.number+'籤 · '+lot.rank;$('reading-title').textContent=lot.title;
    ++readingVisit;read.hidden=false;
    $('lot-text').textContent='第'+lot.number+'籤，'+lot.rank+'，'+lot.title+'。'+lot.fields.聖意.lines.join('，')+'。';
    inspect.setAttribute('aria-label','放大查看第'+lot.number+'籤，'+lot.title);
    const traveller=lot.id===21&&!lot.fields['行人']&&lot.explanation.includes('行人立至');
    const explanation=traveller?esc(lot.explanation).replace('行人立至','<mark>行人立至</mark>'):esc(lot.explanation);
    const cue=traveller?'<small>問行人，見此段</small>':'';
    const topics=Object.keys(lot.fields).filter(label=>label!=='聖意').map(label=>'<button type="button" data-topic="'+esc(label)+'" aria-pressed="false" aria-controls="reading-topic" title="'+esc(categoryDescriptions[label]||label)+'">'+esc(label)+'</button>').join('');
    $('reading-content').innerHTML='<p class="reading-label">聖意</p><p class="poem">'+lot.fields.聖意.lines.map(esc).join('<br>')+'</p><div class="reading-divider"></div><p class="reading-guide">聖意為總覽，分項依所問參看。</p><div class="reading-topics" role="group" aria-label="依所問選擇分項">'+topics+'</div><div id="reading-topic" aria-live="polite" hidden></div><details class="original-explanation"><summary>解曰'+cue+'</summary><p>'+explanation+'</p></details><details id="word-notes" class="word-notes" hidden><summary>字詞參看</summary><dl id="word-note-list"></dl></details>';
    $('reading-content').querySelectorAll('[data-topic]').forEach(button=>button.addEventListener('click',()=>showReadingTopic(readingTopic===button.dataset.topic?null:button.dataset.topic)));
    const original=read.querySelector('.original-explanation');
    original.addEventListener('toggle',()=>{
      if(original.isConnected)renderWordNotes();
    });
    // Only a reader opening a summary asks to be guided to it. A delayed
    // toggle (or a subsequent manual scroll) must not reclaim their place.
    for(const details of [original,$('word-notes')]){
      details.querySelector('summary').addEventListener('click',()=>{
        if(!details.open)revealPassage(details,details.querySelector('mark'));
      });
    }
    showReadingTopic(readingTopic,false);
    rewind(readingScroll);
  }
  function revealPassage(block,focusPart=null,instant=false){
    const visit=readingVisit,start=readingScroll.scrollTop;
    requestAnimationFrame(()=>{
      if(Math.abs(readingScroll.scrollTop-start)>1&&!instant)return;
      if(visit!==readingVisit||choice.phase!=='reading'||!block.isConnected||block.hidden||(block.tagName==='DETAILS'&&!block.open))return;
      let r=block.getBoundingClientRect();
      const v=readingScroll.getBoundingClientRect();
      if(focusPart&&r.height>v.height-24)r=focusPart.getBoundingClientRect();
      const gap=Math.min(15,Math.max(0,(v.height-r.height)/2));
      let dy=0;
      if(r.height>v.height)dy=r.top-v.top-10;
      else if(r.bottom>v.bottom-gap)dy=r.bottom-v.bottom+gap;
      else if(r.top<v.top+gap)dy=r.top-v.top-gap;
      if(Math.abs(dy)>.5)readingScroll.scrollBy({top:dy,behavior:reduced||instant?'instant':'smooth'});
    });
  }
  function showReadingTopic(label,save=true){
    const lot=lots.get(choice.selected),field=label&&label!=='聖意'&&Object.hasOwn(lot.fields,label)?lot.fields[label]:null;
    readingTopic=field?label:null;
    $('reading-content').querySelectorAll('[data-topic]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.topic===readingTopic)));
    $('reading-topic').hidden=!field;
    $('reading-topic').innerHTML=field?'<h3>'+esc(label)+'</h3><p class="category-poem">'+field.lines.map(esc).join('<br>')+'</p>':'';
    renderWordNotes();
    if(save&&choice.phase==='reading'){
      if(field)revealPassage($('reading-topic'));
      else readingScroll.scrollTo({top:0,behavior:reduced?'instant':'smooth'});
    }
    if(save)persist();
  }
  function renderWordNotes(){
    const lot=lots.get(choice.selected),explanationOpen=read.querySelector('.original-explanation').open;
    if(!lot)return;
    const relevant=new Set(['聖意',...(readingTopic?[readingTopic]:[]),...(explanationOpen?['解曰']:[])]);
    const notes=support.entries.filter(entry=>entry.occurrences.some(o=>o.lotId===lot.id&&relevant.has(o.field)));
    $('word-notes').hidden=notes.length===0;
    $('word-note-list').innerHTML=notes.map(n=>'<div><dt>'+esc(n.term)+'</dt><dd>'+esc(n.text)+'</dd></div>').join('');
  }
  // A view of the locked lot never creates a new selection or reading container.
  function measureLot(){
    const area=$('lot-frame').getBoundingClientRect();
    const aspect=S.settings.cardWidth/S.settings.cardHeight;
    const usable=area.height-(!storageAvailable&&height>500?$('storage-note').offsetHeight+12:0);
    const h=Math.max(1,Math.min(usable,area.width/aspect,650));
    fullAnchor={x:area.left+area.width/2,y:area.top+usable/2,height:h};
    lotView.style.setProperty('--lot-action-y',(fullAnchor.y+h/2+Math.min(44,height*.04))+'px');
    const p=S.renderPose(readPose(),camera(),width,height),w=p.projectedHeight*aspect;
    Object.assign(inspect.style,{left:(p.x-w/2)+'px',top:(p.y-p.projectedHeight/2)+'px',width:w+'px',height:p.projectedHeight+'px'});
  }
  function fullPose(){return S.readPose(camera(),width,height,fullAnchor);}
  function seeLot(origin){
    if(origin){
      ++readingVisit;
      readingScroll.scrollTo({top:readingScroll.scrollTop,behavior:'instant'});
    }
    returnTo=origin;
    nextLot.textContent=origin?'返回原處':'讀籤';
    movingLot=origin&&!reduced?{start:performance.now(),out:false}:null;
    phase('viewing');
    if(!modalOpen())nextLot.focus({preventScroll:true});
  }
  function putLotAway(){
    if(choice.phase!=='viewing'||movingLot?.out||modalOpen())return;
    hand=null;
    if(reduced){arriveAtReading();persist();return;}
    movingLot={start:performance.now(),out:true,from:lotScale};
    scene.classList.add('placing');
    lotView.inert=true;
    staticFrame=false;
    persist();
  }
  function arriveAtReading(){
    const previous=returnTo;
    returnTo=null;movingLot=null;lotScale=0;
    scene.classList.remove('placing');
    phase(previous||'reading');
    if(!modalOpen())(previous?inspect:$('reading-title')).focus({preventScroll:true});
  }
  inspect.addEventListener('click',()=>{
    if(!modalOpen()&&['reading','ended'].includes(choice.phase))seeLot(choice.phase);
  });
  nextLot.addEventListener('click',putLotAway);
  // Only a deliberate one-finger lift on the open face advances to the text.
  lotView.addEventListener('pointerdown',e=>{
    hand=null;
    if(e.pointerType==='touch'&&e.isPrimary&&!touchBlocked&&e.target!==nextLot&&
      !returnTo&&!movingLot&&(window.visualViewport?.scale||1)<=1){
      hand={x:e.clientX,y:e.clientY,id:e.pointerId};
      try{lotView.setPointerCapture(e.pointerId);}catch{}
    }
  });
  lotView.addEventListener('pointerup',e=>{
    const start=hand;hand=null;
    if(!start||start.id!==e.pointerId||touchBlocked||returnTo)return;
    const dy=start.y-e.clientY;
    if(dy>46&&dy>Math.abs(e.clientX-start.x)*1.4)putLotAway();
  });
  for(const event of ['pointercancel','lostpointercapture'])lotView.addEventListener(event,()=>{hand=null;});
  window.addEventListener('blur',()=>{hand=null;});
  function select(index){
    if(!browsing()||skyMode||pointer?.dragged||!cards[index])return;
    stopMotion();choice.selected=cards[index].id;choice.selections++;readingTopic=null;selectedIndex=index;liftPose={...cards[index].pose};animationStart=performance.now();
    firstView=compact||height>width;
    cards[index].el.classList.add('selected');renderReading();read.hidden=false;phase('revealing');persist();announce('已选定一张牌，正在翻面。');
  }
  function finish(){
    if(choice.phase!=='reading')return;
    ++readingVisit;
    read.hidden=true;const lot=lots.get(choice.selected);$('ending-title').textContent=lot.title;$('ending-number').textContent='第'+lot.number+'籤 · '+lot.rank;$('ending').hidden=false;phase('ended');persist();$('ending-title').focus({preventScroll:true});announce('本次已结束，仍可回看本签。');
  }
  function review(){
    if(choice.phase!=='ended')return;
    $('ending').hidden=true;read.hidden=false;phase('reading');persist();
    $('reading-title').focus({preventScroll:true});
    // A reload on the ending screen kept the field, but its layout was hidden.
    if(pendingTopicRestore&&readingTopic)revealPassage($('reading-topic'),null,true);
    pendingTopicRestore=false;
  }
  function restart(){
    if(choice.phase!=='ended')return;
    try{sessionStorage.removeItem(storageKey);}catch{storageFail();}
    $('ending').hidden=true;read.hidden=true;choice.selected=null;choice.selections=0;readingTopic=null;selectedIndex=null;restored=false;
    firstView=false;returnTo=null;hand=null;movingLot=null;lotScale=0;
    $('lot-text').textContent='';inspect.setAttribute('aria-label','放大查看本籤');
    ++readingVisit;prayerReview=false;pendingTopicRestore=false;liftPose=null;
    $('reading-content').replaceChildren();
    readingScroll=freshScroller(readingScroll);
    $('reading-title').textContent=$('reading-number').textContent='';
    $('ending-title').textContent=$('ending-number').textContent='';
    for(const panel of [dialog,categoryDialog])panel.querySelectorAll('details[open]').forEach(d=>d.open=false);
    clearPointer();touches.clear();touchBlocked=false;
    skyMode=false;view={ra:0,dec:0};eye=[0,0,0];angle=0;
    buildDeck(C.shuffle(pool,secureRandom));phase('preparing');drawDirty=true;
    showPreparation('contemplating');announce('新一次准备，回到宝像，牌列已重新排列。');
  }
  function size(){
    clearPointer();staticFrame=false;compact=compactQuery.matches;
    const anchor=$('read-card-anchor').getBoundingClientRect();
    readAnchor=anchor.width?{x:anchor.x+anchor.width/2,y:anchor.y+anchor.height/2,height:anchor.height}:null;
    updateHint();width=scene.clientWidth;height=scene.clientHeight;dpr=Math.min(devicePixelRatio||1,2);
    hand=null;measureLot();
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);drawDirty=true;
  }
  function tint(bv){
    if(bv===null) return '213,226,236';
    if(bv<.1) return '192,215,244';
    if(bv<.5) return '216,229,242';
    if(bv<.9) return '237,233,216';
    if(bv<1.4) return '244,213,173';
    return '239,188,148';
  }
  // Keep the sky and deck on a common projection until the last card fades.
  // Looking about changes the camera only. Neither angle nor order is reset.
  function skyFocal(){
    const framed=Math.min(width*1.79,height*1.14);
    return mix(S.focal(height),framed,ease(C.clamp((skyLift-.36)/.64,0,1)));
  }
  function skyControls(active){
    skyMode=active;deck.inert=active;
    scene.classList.toggle('look-mode',active);
    $('sky-mode').setAttribute('aria-pressed',String(active));
    $('reshuffle').hidden=active;$('preparation-open').hidden=active;
    $('sky-controls').hidden=true;dipperTargets=[];
    syncTabStop();updateHint();drawDirty=true;
  }
  function skyTransition(target,lift,duration,delay=0){
    const d=(target.ra-view.ra)%360;
    const yaw=Math.abs(d)>180?d-360*Math.sign(d):d;
    skyFlight={start:performance.now(),duration,delay,from:{...view},yaw,target,fromLift:skyLift,lift,manual:false};
    drawDirty=true;
    if(lift)guideAt=skyFlight.start+duration;
    if(reduced)advanceSky(skyFlight.start);
  }
  function toggleSky(){
    if(!browsing()||skyFlight?.lift===0)return;
    clearPointer();
    if(!skyMode){
      deckView={...view};showDipper=true;
      skyControls(true);
      skyTransition(dipperCentre,1,1080,.22);
      announce('觀星。可拖動或用方向鍵環顧，點北斗切換連線，按 Escape 回到牌前。');
    }else{
      $('sky-controls').hidden=true;
      skyTransition(deckView,0,Math.max(250,skyLift*840));
    }
  }
  function advanceSky(now){
    // Trace the seven catalogue stars just once, then leave a fine guide.
    const level=reduced ? .51 : .34+.36*(1-ease(C.clamp((now-guideAt-1500)/1600,0,1)));
    const progress=reduced?1:C.clamp((now-guideAt+410)/730,0,1);
    if(lineLevel!==level||trace!==progress){
      lineLevel=level;trace=progress;
      if(showDipper)drawDirty=true;
    }
    if(!skyFlight)return;
    const f=skyFlight,t=reduced?1:C.clamp((now-f.start)/f.duration,0,1);
    skyLift=mix(f.fromLift,f.lift,t);
    if(!f.manual){
      const u=ease(C.clamp((t-f.delay)/(1-f.delay),0,1));
      view={ra:f.from.ra+f.yaw*u,dec:mix(f.from.dec,f.target.dec,u)};
    }
    drawDirty=true;
    if(t<1)return;
    if(!f.manual)view={...f.target};
    skyFlight=null;
    if(f.lift===0){
      skyControls(false);eye=[0,0,0];showDipper=false;
      announce('已回到原先的牌位。');
    }
  }
  function panSky(dx,dy){
    if(skyFlight?.lift===0)return;
    if(skyFlight)skyFlight.manual=true;
    const unit=1/(skyFocal()*C.RAD);
    view.ra=(view.ra-dx*unit/Math.max(.45,Math.cos(view.dec*C.RAD)))%360;
    view.dec=C.clamp(view.dec+dy*unit,-85,85);drawDirty=true;
  }
  function touchDipper(){
    if(!skyMode||skyFlight?.lift===0||!browsing())return;
    if(dipperAway){
      showDipper=true;
      skyTransition(dipperCentre,1,760);
    }else{
      showDipper=!showDipper;
      if(showDipper)guideAt=performance.now()-410;
    }
    drawDirty=true;
  }
  // One landmark, attached to the projected asterism when visible. Its edge
  // pointer takes the short way back, including across the 360-degree seam.
  function markDipper(cam,focal){
    const mark=$('dipper-toggle'),region=$('sky-controls');
    const visible=skyLift>.42&&skyFlight?.lift!==0;
    region.hidden=!visible;
    if(!visible)return;
    const pts=dipperRays.map(v=>S.project(v,cam,width,height,focal));
    dipperTargets=pts.filter(Boolean);
    const pivot=pts[3];
    dipperAway=!pivot||pivot.x<0||pivot.x>width||pivot.y<0||pivot.y>height;
    let x,y;
    if(dipperAway){
      const delta=(dipperCentre.ra-view.ra)*C.RAD;
      const bearing=Math.atan2((view.dec-dipperCentre.dec)*C.RAD,Math.atan2(Math.sin(delta),Math.cos(delta)));
      const dx=Math.cos(bearing),dy=Math.sin(bearing);
      const distance=Math.min(width/Math.abs(dx),height/Math.abs(dy))*.5;
      x=width*.5+dx*distance;y=height*.5+dy*distance;
      mark.style.setProperty('--bearing',bearing+'rad');
    }else{
      x=pivot.x-34;y=pivot.y-25;
    }
    mark.classList.toggle('find',dipperAway);
    mark.style.setProperty('--x',x+'px');mark.style.setProperty('--y',y+'px');
    mark.setAttribute('aria-label',dipperAway?'尋回北斗':'北斗連線');
    if(dipperAway)mark.removeAttribute('aria-pressed');
    else mark.setAttribute('aria-pressed',String(showDipper));
    mark.style.opacity=String(C.clamp((skyLift-.42)/.3,0,1));

    if(!showDipper)return;
    ctx.save();ctx.lineWidth=1;ctx.strokeStyle='rgba(229,206,153,'+lineLevel+')';
    ctx.beginPath();
    for(let i=0;i<pts.length-1;i++){
      const a=pts[i],b=pts[i+1],u=C.clamp(trace*(pts.length-1)-i,0,1);
      if(!a||!b||!u)continue;
      const gap=Math.min(.20,4/Math.hypot(b.x-a.x,b.y-a.y));
      const end=mix(gap,1-gap,u);
      ctx.moveTo(mix(a.x,b.x,gap),mix(a.y,b.y,gap));
      ctx.lineTo(mix(a.x,b.x,end),mix(a.y,b.y,end));
    }
    ctx.stroke();ctx.restore();
  }
  function drawSky(){
    ctx.clearRect(0,0,width,height);
    const background=ctx.createRadialGradient(width*.48,height*.38,0,width*.5,height*.5,width*.8);
    background.addColorStop(0,'#0c1825');background.addColorStop(.6,'#060f1b');background.addColorStop(1,'#020711');
    ctx.fillStyle=background;ctx.fillRect(0,0,width,height);
    const cam=S.camera(view.ra*C.RAD,view.dec*C.RAD);projected=[];
    const focal=skyFocal();
    for(const star of stars){
      const p=S.project(star.v,cam,width,height,focal);
      if(!p||p.x < -20||p.x>width+20||p.y < -20||p.y>height+20)continue;
      const radius=C.clamp(1.85*Math.pow(10,-.12*star.mag),.38,2.9)*(1+.38*skyLift);
      const alpha=C.clamp(.92-.085*star.mag+.10*skyLift,.28,.98),rgb=tint(star.bv);
      if(star.mag<3.4){
        const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius*(6+skyLift));
        glow.addColorStop(0,'rgba('+rgb+','+(alpha*(.19+.10*skyLift))+')');glow.addColorStop(1,'rgba('+rgb+',0)');
        ctx.fillStyle=glow;ctx.beginPath();ctx.arc(p.x,p.y,radius*(6+skyLift),0,C.TAU);ctx.fill();
      }
      ctx.fillStyle='rgba('+rgb+','+alpha+')';ctx.beginPath();ctx.arc(p.x,p.y,radius,0,C.TAU);ctx.fill();
      projected.push({...p,id:star.id,mag:star.mag});
    }
    if(skyMode)markDipper(cam,focal);
    drawDirty=false;
  }
  function poseFor(index){
    const p=S.ringPose(index,cards.length,angle,compact),lean=.12+(reduced?0:C.clamp(velocity+edgeVelocity,-1.3,1.3)*.045);
    // A narrow portrait view sees only three neighbouring faces. Turn the
    // side planes slightly inwards, keeping touch and WebGL on the same basis.
    const turn=compact?C.clamp((.84-width/height)/.35,0,1)*.16*Math.tanh(Math.sin(p.theta)/.18):0;
    const yaw=p.theta+turn;
    if(turn)p.right=[Math.cos(yaw),0,-Math.sin(yaw)];
    p.up=[Math.sin(yaw)*Math.sin(lean),Math.cos(lean),Math.cos(yaw)*Math.sin(lean)];return p;
  }
  function camera(){return S.camera(view.ra*C.RAD,view.dec*C.RAD,eye);}
  function readPose(){return S.readPose(camera(),width,height,readAnchor);}
  function applyPose(card,p){
    const render=S.renderPose(p,camera(),width,height);card.pose={...p,...render};
    card.el.style.transform=render.transform;card.el.style.zIndex=choice.phase!=='browsing'&&card.index===selectedIndex?1600:p.layerZ??Math.round(1400-render.depth*50);
    card.el.style.opacity=p.opacity;card.el.style.display=render.visible&&p.opacity>.003?'block':'none';
    card.el.style.pointerEvents=render.visible&&browsing()&&!skyMode?'auto':'none';
    card.el.style.setProperty('--surface-light',.84+.16*Math.max(0,Math.cos(p.theta||0)));
  }
  function tick(now){
    const elapsed=(now-lastTime)/1000,dt=Math.min(elapsed,.05);lastTime=now;
    const shuffling=choice.phase==='shuffling';
    const wash=shuffling?C.clamp((now-animationStart)/(reduced?260:1460),0,1):0;
    if(wash===1)endShuffle();
    const centre=shuffling?nearestSlot():0;
    const half=shuffling?Math.max(4,Math.ceil(Math.atan((width/2+110)/S.focal(height))/step)):0;
    if(skyMode)advanceSky(now);
    const stationary=(choice.phase==='viewing'&&!movingLot)||choice.phase==='preparing'||
      choice.phase==='reading'||choice.phase==='ended'||(skyMode&&skyLift===1);
    if(stationary&&staticFrame&&!drawDirty){requestAnimationFrame(tick);return;}
    staticFrame=stationary;
    if(dt>0){frames.push(elapsed*1000);if(frames.length>300)frames.shift();}
    if(browsing()&&!pointer&&!skyMode){
      edgeVelocity=mix(edgeVelocity,edgeTarget,1-Math.exp(-dt*(edgeTarget?7:22)));
      if(Math.abs(edgeVelocity)<.0005)edgeVelocity=0;
      if(coasting&&velocity){
        const decay=Math.exp(-dt*coastDrag);
        angle+=velocity*(1-decay)/coastDrag+edgeVelocity*dt;
        velocity*=decay;
        if(Math.abs(velocity)<.009){velocity=0;coasting=false;}
      }else{
        angle+=(velocity+edgeVelocity)*dt;velocity*=Math.exp(-dt*(reduced?30:8));if(Math.abs(velocity)<.0005)velocity=0;
      }
    }
    eye=eye.map((v,i)=>mix(v,reduced||skyMode||!browsing()?0:eyeTarget[i],1-Math.exp(-dt*5)));
    if(browsing())syncTabStop();
    const closeUp=choice.phase==='revealing'&&firstView;
    const duration=reduced?30:(choice.phase==='entering'?1500:closeUp?1300:1850);
    const progress=C.clamp((now-animationStart)/duration,0,1),t=ease(progress);
    const flip=closeUp?ease(C.clamp((progress-.24)/.68,0,1)):ease(C.clamp((progress-.3)/.62,0,1));
    if(choice.phase==='revealing'&&!closeUp&&progress>.88)scene.classList.add('reading-arriving');
    if(choice.phase==='viewing'){
      const u=movingLot&&!reduced?C.clamp((now-movingLot.start)/480,0,1):1;
      lotScale=movingLot?.out?movingLot.from*(1-ease(u)):ease(u);
      if(movingLot?.out&&u>.68&&returnTo!=='ended')scene.classList.add('reading-arriving');
      if(u===1){
        if(movingLot?.out)arriveAtReading();
        else movingLot=null;
      }
    }
    for(const card of cards){
      let p=poseFor(card.index);card.hover=mix(card.hover,hovered===card.index?1:0,1-Math.exp(-dt*12));
      if(choice.phase==='preparing')p.opacity=0;
      else if(choice.phase==='entering'){p.position=p.position.map((v,i)=>i===1?v-(1-t)*.2:v*(1+(1-t)*.25));p.opacity=t;}
      else if(choice.phase==='shuffling'){
        const i=card.index-centre,offset=i-cards.length*Math.round(i/cards.length);
        if(reduced)p.opacity=1-.58*Math.sin(wash*Math.PI);
        else if(Math.abs(offset)>half)p.opacity=0;
        else p=S.shufflePose(poseFor,centre,offset,half,wash,width,height);
      }
      else if(choice.phase==='browsing'){
        p.position=p.position.map((v,i)=>i===1?v+card.hover*.04:v*(1-card.hover*.012));
        if(prayerReview)p.opacity=0;
        if(skyMode){
          const sink=ease(Math.min(1,skyLift/.36));
          p.position[1]-=sink*1.34;p.opacity=1-sink;
        }
      }
      else if(card.index===selectedIndex){
        if(choice.phase==='revealing'){
          p=S.travel(liftPose,closeUp?fullPose():readPose(),camera(),t,closeUp?.12:.22);
          if(flip>=.5)card.el.classList.add('flipped');
          card.el.style.setProperty('--reveal-angle',(180*flip)+'deg');
        }
        else if(choice.phase==='viewing')p=S.travel(readPose(),fullPose(),camera(),lotScale,.045);
        else p=readPose();
      }else p.opacity*=1-(choice.phase==='revealing'?(closeUp?ease(Math.min(1,progress/.65)):t):1);
      p.hover=card.hover;p.flip=card.index===selectedIndex?(choice.phase==='revealing'?flip:1):0;
      applyPose(card,p);
    }
    if(choice.phase==='entering'&&progress===1){hidePreparation();phase('browsing');hint.focus({preventScroll:true});announce('牌列已展开。'+hint.textContent+'。');}
    if(choice.phase==='revealing'&&progress===1){
      const selected=cards[selectedIndex].el;
      selected.style.removeProperty('--reveal-angle');
      selected.setAttribute('aria-label','所选第'+lots.get(choice.selected).number+'籤');
      if(firstView){lotScale=1;seeLot(null);}
      else arriveAtReading();
      announce('已显示第'+lots.get(choice.selected).number+'籤。');
    }
    if(drawDirty)drawSky();
    window.drawCardMaterial?.();
    requestAnimationFrame(tick);
  }
  function ignoreTarget(target){return !!target.closest?.('header,footer,#attunement,#preparation,#reading,#ending,#sky-controls,dialog');}
  function clearPointer(){
    const id=pointer?.id;pointer=null;
    if(id!==undefined&&scene.hasPointerCapture(id))scene.releasePointerCapture(id);
    scene.classList.remove('dragging');stopMotion();
  }
  document.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;
    touchInput=true;updateHint();touches.add(e.pointerId);
    if(touches.size>1){hand=null;touchBlocked=true;clearPointer();}
  },true);
  for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{
    if(e.pointerType==='touch'){touches.delete(e.pointerId);if(!touches.size)touchBlocked=false;}
  });
  scene.addEventListener('pointerdown',e=>{
    const onDipper=skyMode&&e.target===$('dipper-toggle');
    if(skyFlight?.lift===0||e.button!==0||!browsing()||(!onDipper&&ignoreTarget(e.target))||touchBlocked)return;
    const card=e.target.closest('.oracle-card'),moving=e.pointerType==='touch'&&Math.abs(velocity)>.065;
    stopMotion();pointer={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,time:performance.now(),started:performance.now(),dragged:false,axis:null,card,suppressSelection:moving};
    if(pointer.type==='touch')pointer.samples=[{x:e.clientX,t:e.timeStamp}];
    pointer.onDipper=onDipper;
    try{scene.setPointerCapture(e.pointerId);}catch{}
    e.preventDefault();
  });
  scene.addEventListener('pointermove',e=>{
    if(pointer&&pointer.id===e.pointerId){
      const dx=e.clientX-pointer.lastX,dy=e.clientY-pointer.lastY,now=performance.now(),dt=Math.max((now-pointer.time)/1000,.008),totalX=e.clientX-pointer.x,totalY=e.clientY-pointer.y;
      if(!pointer.dragged&&Math.hypot(totalX,totalY)>(pointer.type==='touch'?8:6)){
        pointer.dragged=true;
        pointer.axis=pointer.type==='touch'&&!skyMode&&Math.abs(totalY)>Math.abs(totalX)*1.1?'vertical':'horizontal';
      }
      if(pointer.dragged&&pointer.axis!=='vertical'){
        scene.classList.add('dragging');
        if(skyMode)panSky(dx,dy);
        else{
          // Use the same focal length as the projected card. The centre tracks
          // finger travel; a fast release, not a slow drag, carries the ring on.
          const touch=pointer.type==='touch';
          const move=(touch&&pointer.samples.length===1?totalX:dx)/S.focal(height);
          angle+=move;
          velocity=touch?trackTouch(pointer,e.clientX,e.timeStamp):C.clamp(move/dt,-1.8,1.8);
        }
      }
      pointer.lastX=e.clientX;pointer.lastY=e.clientY;pointer.time=now;return;
    }
    if(!browsing()||skyMode||e.pointerType==='touch'||touchBlocked||ignoreTarget(e.target)){edgeTarget=0;scene.classList.remove('edge-left','edge-right');return;}
    const x=e.clientX/width*2-1;
    eyeTarget=[x*.06,-(e.clientY/height-.5)*.10,0];
    const inBand=e.clientY>100&&e.clientY<height-90,depth=C.clamp((Math.abs(x)-.6)/.36,0,1);
    edgeTarget=inBand&&depth>0?-Math.sign(x)*(reduced?.22:.52)*Math.pow(depth,1.5):0;
    if(edgeTarget)velocity=0;
    scene.classList.toggle('edge-left',edgeTarget>0);scene.classList.toggle('edge-right',edgeTarget<0);
  });
  scene.addEventListener('pointerup',e=>{
    if(!pointer||pointer.id!==e.pointerId)return;
    const p=pointer;pointer=null;scene.classList.remove('dragging');if(scene.hasPointerCapture(e.pointerId))scene.releasePointerCapture(e.pointerId);
    if(p.type==='touch'&&p.dragged&&!skyMode){
      const gap=e.timeStamp-p.samples[p.samples.length-1].t;
      velocity*=C.clamp((100-gap)/70,0,1);
      coasting=true;
    }
    if(reduced||performance.now()-p.time>100)velocity=0;
    if(skyMode&&!p.dragged&&!touchBlocked&&performance.now()-p.started<600&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<12){
      if(p.onDipper||(!dipperAway&&dipperTargets.some(s=>Math.hypot(s.x-e.clientX,s.y-e.clientY)<26)))touchDipper();
    }
    if(!p.dragged&&!p.suppressSelection&&!(p.type==='touch'&&performance.now()-p.started>600)&&!touchBlocked&&!skyMode&&p.card){const end=document.elementFromPoint(e.clientX,e.clientY)?.closest('.oracle-card');if(end===p.card)select(Number(p.card.dataset.slot));}
  });
  scene.addEventListener('pointerleave',e=>{if(!pointer&&e.pointerType!=='touch')stopMotion();});
  scene.addEventListener('lostpointercapture',e=>{if(pointer?.id===e.pointerId)clearPointer();});
  scene.addEventListener('pointercancel',clearPointer);
  scene.addEventListener('contextmenu',e=>{if(browsing()&&e.target.closest('.oracle-card'))e.preventDefault();});
  window.addEventListener('blur',()=>{clearPointer();touches.clear();touchBlocked=false;});
  scene.addEventListener('wheel',e=>{
    if(!browsing()||(ignoreTarget(e.target)&&e.target!==$('dipper-toggle'))||e.ctrlKey)return;
    e.preventDefault();stopMotion();const unit=e.deltaMode===1?16:e.deltaMode===2?height:1;
    const delta=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*unit;
    if(skyMode)panSky(-e.deltaX*unit,-e.deltaY*unit);else angle+=C.clamp(delta,-350,350)/S.focal(height);
  },{passive:false});
  document.addEventListener('keydown',e=>{
    if(modalOpen())return;
    if(e.key==='Escape'&&choice.phase==='viewing'){e.preventDefault();putLotAway();return;}
    if(e.key==='Escape'&&prayerReview){begin();return;}
    if(e.key==='Escape'&&choice.phase==='preparing'&&preparationMode==='ritual'){contemplate();return;}
    if(skyMode&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
      if(e.key==='Escape'){e.preventDefault();toggleSky();$('sky-mode').focus({preventScroll:true});return;}
      const delta={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
      if(Array.isArray(delta)){e.preventDefault();panSky(delta[0]*40,delta[1]*40);}
      return;
    }
    if(!browsing()||skyMode||ignoreTarget(e.target)&&e.target!==hint)return;
    if(e.altKey||e.metaKey||e.ctrlKey||pointer)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();keyboardMove(e.key==='ArrowRight'?-1:1);
    }else if((e.key==='Enter'||e.key===' ')&&(e.target===hint||e.target===document.body||e.target.closest('.oracle-card'))){
      e.preventDefault();if(!e.repeat)select(nearestSlot());
    }
  });
  $('sky-mode').addEventListener('click',toggleSky);
  $('preparation-open').addEventListener('click',()=>{
    if(!browsing()||skyMode)return;stopMotion();prayerReview=true;scene.classList.add('reviewing-prayer');$('begin').textContent='繼續選牌';phase('browsing');showPreparation('ritual');
  });
  // Pointer activation is handled above, so dragging from the label still pans.
  $('dipper-toggle').addEventListener('click',e=>{if(!e.detail)touchDipper();});
  $('source-open').addEventListener('click',()=>{openReference(dialog);});$('source-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',updateHint);
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  $('category-content').innerHTML=support.categories.map(c=>'<div><dt>'+esc(c.label)+'</dt><dd>'+esc(c.text)+'</dd></div>').join('');
  let categoryOpener=null;
  for(const id of ['category-open','reading-guide-open'])$(id).addEventListener('click',()=>{categoryOpener=$(id);openReference(categoryDialog);});
  $('category-close').addEventListener('click',()=>categoryDialog.close());
  categoryDialog.addEventListener('close',()=>{updateHint();if(categoryOpener?.isConnected&&!categoryOpener.closest('[inert]'))categoryOpener.focus({preventScroll:true});});
  categoryDialog.addEventListener('click',e=>{if(e.target===categoryDialog){const r=categoryDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)categoryDialog.close();}});
  $('reading-sources').hidden=!support.sources.length;
  $('reading-source-links').innerHTML=support.sources.map(s=>'<a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.title)+'</a>').join('');
  $('begin').addEventListener('click',begin);$('reshuffle').addEventListener('click',shuffleDeck);$('finish').addEventListener('click',finish);$('review').addEventListener('click',review);$('restart').addEventListener('click',restart);
  $('ritual-start').addEventListener('click',openRitual);$('focus-return').addEventListener('click',contemplate);
  $('deity').addEventListener('error',()=>{
    if($('deity').dataset.fallback)return;
    $('deity').dataset.fallback='source';$('deity').src=document.querySelector('.deity-source').src;
    $('deity').alt='玄天上帝宝像，国立台湾历史博物馆藏《玄帝画像挂轴》原图。';
  });
  new ResizeObserver(size).observe(scene);document.addEventListener('visibilitychange',()=>{clearPointer();touches.clear();touchBlocked=false;lastTime=performance.now();});
  window.studyState=(renderOnly=false)=>({phase:choice.phase,preparationMode,selectedId:choice.selected,selections:choice.selections,readingTopic,order:[...order],angle,skyMode,prayerReview,
    space:S.settings,fieldOfView:S.fieldOfView(),lookMode:skyMode,skyFocal:skyFocal(),starCount:stars.length,visibleStars:projected.length,view:{yawDegrees:view.ra,pitchDegrees:view.dec,eye:[...eye]},reducedMotion:reduced,
    input:{edgeTarget,edgeVelocity,dragging:!!pointer?.dragged,touchInput,touchBlocked,activeTouches:touches.size},compactLayout:compact,readAnchor,contentVersion:book.version,storageAvailable,restored,
    frameMedianMs:renderOnly?null:[...frames].sort((a,b)=>a-b)[Math.floor(frames.length/2)]||null,cards:cards.map(c=>({id:c.id,slot:c.index,...c.pose}))});
  renderRitual();size();
  let saved=null;
  try{
    const value=sessionStorage.getItem(storageKey);if(value){const candidate=JSON.parse(value);
      const sameDeck=candidate.deckId===book.deckId||candidate.version===book.version||candidate.version==='hfl-working-2026-12-10';
      if(sameDeck&&['viewing','reading','ended'].includes(candidate.phase)&&Array.isArray(candidate.order)&&candidate.order.length===pool.length&&new Set(candidate.order).size===pool.length&&candidate.order.every(id=>pool.includes(id))&&pool.includes(candidate.selected)&&Number.isFinite(candidate.angle)&&Number.isFinite(candidate.view?.ra)&&Number.isFinite(candidate.view?.dec))saved=candidate;
      else sessionStorage.removeItem(storageKey);
    }
  }catch{try{sessionStorage.removeItem(storageKey);}catch{storageFail();}}
  buildDeck(saved?saved.order:C.shuffle(pool,secureRandom));
  if(saved){
    angle=saved.angle;view=saved.view;choice.selected=saved.selected;choice.selections=1;readingTopic=typeof saved.readingTopic==='string'?saved.readingTopic:null;selectedIndex=order.indexOf(saved.selected);restored=true;
    cards[selectedIndex].el.classList.add('selected','flipped');hidePreparation();renderReading();read.hidden=false;phase('reading');
    if(saved.phase==='viewing'){lotScale=1;seeLot(null);}
    else if(saved.phase==='ended'){pendingTopicRestore=!!readingTopic;finish();}else{
      $('reading-title').focus({preventScroll:true});
      if(readingTopic)revealPassage($('reading-topic'),null,true);
      persist();
    }announce('已恢复本标签页上一次选择。');
  }else {phase('preparing');showPreparation('contemplating',false);}
  drawSky();requestAnimationFrame(tick);
})();
