window.NY2027Wishes=(()=>{
  const {sin,cos,random}=Math;
  const {noteThemes,universalWishes}=NY2027_CONFIG.common;
  let jobs=[],stage;
  function stop(){
    jobs.forEach(clearTimeout);jobs=[];
    if(stage)stage.replaceChildren();
  }
  // Resample by arc length so the cusp and bottom point don't collect stacks.
  function outline(){
    const curve=[];
    let length=0;
    for(let i=0;i<=720;i++){
      const t=i*Math.PI/360,x=16*sin(t)**3,y=-(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t));
      if(i)length+=Math.hypot(x-curve[i-1].x,y-curve[i-1].y);
      curve.push({x,y,d:length});
    }
    return Array.from({length:36},(_,i)=>curve.find(p=>p.d>=length*i/36));
  }
  function run(root,mode,onComplete){
    stop();stage=root;
    function at(ms,fn){jobs.push(setTimeout(fn,ms))}
    function finish(skipped=false){stop();onComplete(skipped)}
    const pool=universalWishes.slice();
    mode.specialWishes.forEach((v,i)=>pool.splice(i*2,0,v));
    const mobile=innerWidth<680,count=mobile?78:115;
    const heart=document.createElement('div');
    heart.className='heart';stage.append(heart);
    const cards=Array.from({length:count},(_,i)=>{
      const card=document.createElement('div'),theme=noteThemes[(i+Math.floor(i/5))%6];
      card.className='wish-card';
      card.innerHTML='<small><i></i> ✨ 2027</small><strong></strong>';
      const phrase=pool[i%pool.length];
      card.lastChild.textContent=phrase;
      card.lastChild.style.fontSize=Math.min(13,91/Array.from(phrase).length)+'cqw';
      Object.assign(card.style,{color:theme.text,background:theme.bg,borderColor:theme.border});
      card.firstChild.style.color=theme.tag;
      card.style.setProperty('--tilt',random()*10-5+'deg');
      heart.append(card);return card;
    });
    function place(i,x,y,width,height){
      const el=cards[i];
      Object.assign(el.style,{left:x+'%',top:y+'%',width:width+'px',height:height+'px'});
      el.classList.add('pop');NY2027Audio.playWishPop(i);
    }
    const w=innerWidth,h=innerHeight;
    const positions=[[50,39],[29,53],[71,55],[30,67],[70,28],[28,23]];
    [0,820,1430,1920,2310,2620].forEach((ms,i)=>at(ms,()=>place(i,...positions[i],Math.min(182,w*.4),Math.min(87,h*.13))));
    const unit=Math.min(w/41,h/39);
    at(3000,()=>{
      cards.slice(0,6).forEach(c=>c.classList.remove('pop'));
      heart.classList.add('forming');
    });
    outline().forEach(({x,y},i)=>at(3020+i*62,()=>place(i,50+x*unit/w*100,49+(y-2.5)*unit/h*100,unit*6.25,unit*3.5)));
    at(5400,()=>{
      heart.classList.add('beat');NY2027Fireworks.burstSalvo(5);
      const message=document.createElement('div');message.className='blessing';
      message.textContent=mode.specialWishes[0];heart.append(message);
    });
    at(7200,()=>{
      const skip=document.createElement('button');
      skip.className='skip';skip.textContent='跳过特效，直接拆信 →';skip.onclick=()=>finish(true);stage.append(skip);
      heart.className='heart flood';heart.querySelector('.blessing')?.remove();
      // Sample across the remaining gaps, with extra room between peers in one layer.
      const spots=[];
      cards.forEach((card,i)=>{
        const layer=Math.floor(i*5/count);
        const width=mobile?126+26*random():175+40*random();
        const height=mobile?46+(width-126)*.30:Math.min(68,width/3+1);
        let x,y,best=-1;
        for(let j=0;j<36;j++){
          const u=.27*width+random()*(w-.54*width),v=.32*height+random()*(h-.64*height);
          let score=Infinity;
          for(const p of spots){
            const dx=(p.x-u)/width,dy=(p.y-v)/height;
            score=Math.min(score,(dx*dx+dy*dy)*(p.layer===layer?1:2.2));
          }
          if(score>best){best=score;x=u;y=v}
        }
        spots.push({x,y,layer});
        card.classList.remove('pop');
        card.style.zIndex=10+layer*10;
        card.style.setProperty('--tilt',random()*6-3+'deg');
        const theme=noteThemes[i%noteThemes.length];
        Object.assign(card.style,{color:theme.text,background:theme.bg,borderColor:theme.border});
        card.firstChild.style.color=theme.tag;
        card.style.setProperty('--bar',theme.border);
        card.lastChild.style.fontSize='min(17px,'+Math.min(12,91/Array.from(card.lastChild.textContent).length)+'cqw)';
        const start=layer*610+random()*490;
        at(start,()=>place(i,100*x/w,100*y/h,width,height));
        at(4700+(4-layer)*280+random()*165,()=>card.classList.add('fade'));
      });
    });
    at(13100,()=>{
      for(let i=0;i<30;i++){
        const point=document.createElement('i');
        point.className='inward-star';
        point.style.setProperty('--angle',i*137.508+'deg');
        point.style.setProperty('--radius',32+random()*34+'vmax');
        point.style.animationDelay=random()*240+'ms';
        stage.append(point);
      }
    });
    at(14500,finish);
  }
  return {run,stop};
})();
