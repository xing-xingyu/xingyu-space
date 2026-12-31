window.NY2027Fireworks = (() => {
  'use strict';
  const {sin,cos,exp,sqrt,random:rand,PI}=Math, tau=PI*2;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const pink='#ff8ec4',peach='#ffa07a',gold='#ffd98a',ice='#78dcff',
    lilac='#c59bff',mint='#7effdc',rose='#ff6e9c',white='#fff4dc';
  const colors=[pink,peach,gold,ice,lilac,mint,rose,white];
  // Bound the sprite cache to 17 shades per gradient.
  function ramp(a,b,c){
    const shades=Array.from({length:17},(_,i)=>{
      const from=i<8?a:b,to=i<8?b:c,k=i<8?i/8:(i-8)/8;
      return '#'+[1,3,5].map(j=>{
        const x=parseInt(from.slice(j,j+2),16),y=parseInt(to.slice(j,j+2),16);
        return Math.round(x+(y-x)*k).toString(16).padStart(2,'0');
      }).join('');
    });
    return u=>shades[Math.round(clamp(u)*16)];
  }
  const heart=ramp(gold,pink,rose),lotus=ramp(gold,peach,pink),
    planet=ramp(lilac,ice,mint),wing=ramp(ice,lilac,pink),
    spiral=ramp(gold,ice,mint),willowTint=ramp(white,gold,peach),
    parentTint=ramp(gold,peach,rose),childTint=ramp(mint,ice,lilac),
    ray=ramp(white,ice,lilac);
  const types=['doubleHeart','lotus','saturn','butterfly','galaxy','willow','double','starburst'];
  const aliases={heart:'doubleHeart',ring:'saturn',crackle:'starburst',chrysanthemum:'sphere'};
  const sparks=[],rockets=[],lights=[],lamps=[],words=[],sprites=new Map();
  let w,h,m,b,mode='idle',last=0,next=Infinity,slow=0,slot=0,permanent=null;
  const stars=Array.from({length:480},()=>[rand(),rand()*.81,.25+rand()**4*1.4,rand()*tau]);
  function tile(width,height=width){
    const c=document.createElement('canvas');c.width=width;c.height=height;return c;
  }
  function sprite(color,core=false){
    const key=color+core;
    if(!sprites.has(key)){
      const el=tile(64),c=el.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);
      if(core==='dust'){
        // White diameter = 2 × .19 × halo radius (0.71–1.45 CSS px).
        g.addColorStop(0,'#ffffff');g.addColorStop(.19,'#ffffff');
        g.addColorStop(.26,color);g.addColorStop(.48,color+'60');
      }else if(core){
        g.addColorStop(0,'#ffffff');g.addColorStop(.12,'#fffdeb');
        g.addColorStop(.22,color+'ed');g.addColorStop(.44,color+'49');
      }else{
        g.addColorStop(0,color);g.addColorStop(.34,color+'65');
      }
      g.addColorStop(1,color+'00');c.fillStyle=g;c.fillRect(0,0,64,64);
      sprites.set(key,el);
    }
    return sprites.get(key);
  }
  function glow(c,color,x,y,r,opacity=1){
    c.globalAlpha=clamp(opacity);c.drawImage(sprite(color),x-r,y-r,2*r,2*r);c.globalAlpha=1;
  }
  function gem(img,x,y,r,a){
    m.globalAlpha=clamp(a);m.drawImage(img,x-r,y-r,2*r,2*r);
  }
  function resize(){
    w=innerWidth;h=innerHeight;
    for(const c of [b,m,overlay].filter(Boolean)){
      const d=Math.min(devicePixelRatio,c===b?1:1.65);
      c.canvas.width=w*d;c.canvas.height=h*d;c.scale(d,d);
    }
  }
  function line(c,x,y,X,Y,color,width,alpha){
    c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=width;
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();c.globalAlpha=1;
  }
  const motes=Array.from({length:230},()=>[rand(),rand(),rand(),rand()*tau]);
  const distant=[];
  let nextLamp=0;
  const trail=[];
  let pointer,lastMove=-Infinity,overlay;
  function sprinkle(e){
    const now=performance.now(),x=e.clientX,y=e.clientY;
    if(now-lastMove<12)return;
    const start=pointer&&now-lastMove<95?pointer:{x,y};
    const count=Math.min(20,3+Math.floor(Math.hypot(x-start.x,y-start.y)/4));
    for(let i=1;i<=count;i++){
      const k=i/count;
      trail.push({x:start.x+(x-start.x)*k,y:start.y+(y-start.y)*k,
        dx:rand()*48-18,dy:rand()*48-36,born:now/1000,life:.38+rand()*.54,
        color:rand()<.58?'#ffdc91':'#a8e8ff',phase:rand()*tau});
    }
    if(trail.length>260)trail.splice(0,trail.length-260);
    pointer={x,y};lastMove=now;
  }
  function drawTrail(t){
    if(!overlay)return;
    if(!trail.length&&!pointer)return;
    overlay.clearRect(0,0,w,h);
    for(let i=trail.length-1;i>=0;i--){
      const p=trail[i],u=Math.max(0,(t-p.born)/p.life);
      if(u>=1){trail.splice(i,1);continue}
      const x=p.x+p.dx*u+6*sin(p.phase+u*6),y=p.y+p.dy*u+24*u*u;
      const a=(1-u)*(.75+.25*cos(p.phase+u*13));
      glow(overlay,p.color,x,y,6,a*.6);
      overlay.globalAlpha=a;overlay.fillStyle=p.color;overlay.fillRect(x-1,y-1,2,2);
      if(p.phase<1.3)diamond(overlay,x,y,5*(1-u),a);
    }
    if(!trail.length)pointer=null;
  }
  function stardust(c,t){
    c.save();
    for(let i=0;i<18;i++){
      const [u,v,k,a]=motes[i];
      const x=w*u+24*cos(t*.24+a),y=h*((v+1-t*.009%1)%1);
      glow(c,crystal[i%4],x,y,18+42*k,.055+.032*sin(t+a));
    }
    for(const [u,v,k,a] of motes){
      const x=u*w+14*sin(t*.64+a)+6*sin(t*.31),y=((v+t*(.012+k*.021))%1)*h;
      const alpha=.4+.32*sin(t*1.5+a),r=.55+k,color=crystal[Math.floor(k*4)];
      glow(c,color,x,y,4*r,alpha*.53);
      c.globalAlpha=alpha;c.fillStyle=color;c.fillRect(x,y,r,r);
      const blink=sin(t*(1.6+k)+a);
      if(k>.68&&blink>.94)diamond(c,x,y,5*k,blink**26);
    }
    c.restore();
  }
  function nightAir(t){
    stardust(m,t);
    if((mode==='idle'||mode==='reading')&&t>=nextLamp){
      distant.push({start:t,x:rand()>.5?.08+rand()*.19:.73+rand()*.19});
      nextLamp=t+(mode==='reading'?2.6:4)+rand()*2;
    }
    for(let i=distant.length-1;i>=0;i--){
      const l=distant[i],u=(t-l.start)/16;
      if(u>=1){distant.splice(i,1);continue}
      const x=w*l.x+10*sin(u*8+l.x*7),y=h*(.73-.36*u),a=Math.min(1,u*7,(1-u)*4)*.8;
      m.save();m.translate(x,y);m.rotate(.12*sin(t+l.x*6));m.scale(1-u*.55,1-u*.55);
      glow(m,'#ff8434',0,0,21,a);
      m.globalAlpha=a;m.fillStyle='#ff853a';m.beginPath();
      m.moveTo(-4,-5);m.quadraticCurveTo(0,-7,4,-5);m.lineTo(2.5,5);m.lineTo(-2.5,5);m.fill();
      m.fillStyle='#ffef93';m.fillRect(-2,1,4,3);m.restore();
    }
  }
  function sky(t){
    nightAir(t);
    for(const [x,y,r,p] of stars){
      const a=.55+.42*sin(t*1.6+p);
      if(r>1.27){
        glow(m,'#97caff',x*w,y*h,r*7,a);
        line(m,x*w,y*h-r*4,x*w,y*h+r*4,'#fff6dc',.7,a);
        line(m,x*w-r*3,y*h,x*w+r*3,y*h,'#ffffff',.7,a);
      }
      m.globalAlpha=a;m.fillStyle='#fff9dc';m.fillRect(x*w,y*h,r,r);
    }
    m.globalAlpha=1;
    for(let j=0;j<2;j++){
      const u=(t+j*4.3)%9;
      if(u<1.35){
        const x=w*(.95-j*.45)-u*h*.41,y=h*(.035+.21*u);
        const g=m.createLinearGradient(x,y,x+148,y-76);
        g.addColorStop(0,j?'#ffcee7':'#b5faff');g.addColorStop(1,'#bddcff00');
        line(m,x,y,x+148,y-76,g,1.35,sin(Math.PI*u/1.35));
      }
      m.beginPath();
      for(let i=0;i<=60;i++)m.lineTo(w*i/60,h*(.55+j*.04+.08*sin(i*.116+t*.22)+.025*cos(i*.24-t*.18)));
      m.lineTo(w,0);m.lineTo(0,0);
      const g=m.createLinearGradient(0,h*.26,0,h*.66);
      g.addColorStop(0,'#93eaff00');g.addColorStop(1,j?'#c47aff17':'#60ffef21');
      m.fillStyle=g;m.fill();
    }
    for(let i=0;i<90;i++){
      const k=i/90;
      line(m,w*.5+sin(i*46+t)*w*.08,h*(.84+.16*k),w*.5+sin(i*46+t)*w*.08+4+18*k,h*(.84+.16*k),'#ffe3c1',1,.17+.15*sin(i+t*3));
    }
  }

  const forewing = [[0, 0.09], [0.20, 0.43], [0.53, 0.64], [0.86, 0.718],
    [0.945, 0.61], [0.87, 0.36], [0.73, 0.14], [0.56, 0.01], [0.23, -0.02]];
  const hindwing = [[0.17, 0.015], [0.50, 0.008], [0.70, -0.13], [0.65, -0.32],
    [0.51, -0.44], [0.32, -0.51], [0.16, -0.40], [0.04, -0.17]];
  function wingCurve(path, t, axis) {
    const k = Math.floor(t), f = t - k;
    const a = path[Math.max(0, k - 1)][axis], b = path[k][axis];
    const c = path[k + 1][axis], d = path[Math.min(k + 2, path.length - 1)][axis];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  }

  // Project the original sculpture surfaces into a local, unit-radius sky.
  function shape(type,i,n,base){
    const u=rand(),v=2*rand()-1,a=tau*rand(),part=i/n;
    let x=cos(a)*sqrt(1-v*v),y=sin(a)*sqrt(1-v*v),z=v,color=base;
    if(type==='doubleHeart'){
      if(part<.84){
        const t=Math.acos(2*u-1)*(v<0?-1:1),s=(part<.54?1:.7)*(.96+.06*rand());
        x=.86*sin(t)**3*s;y=-(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t)+2.1)*.053*s;
        z=.42*cos(a)*s;color=heart((part<.54?.55:0)+.45*u);
      }else{x=cos(a);y=.3*sin(a)+.27*x;z=sin(a);color=gold}
    }else if(type==='lotus'){
      const layer=i%4,p=12-2*layer,t=sqrt(u),angle=(Math.floor(rand()*p)+.46*layer)*tau/p;
      const r=(.985-.195*layer)*t,edge=(i%3?v:Math.sign(v))*sin(PI*t)**.7,side=edge*(.234-layer*.024);
      z=r*sin(angle)+side*cos(angle);x=r*cos(angle)-side*sin(angle);
      y=.9*(.36-(.43+layer*.215)*t*t-edge*edge*.155)+z*.435;
      color=lotus(t*(1-layer*.28));
      if(part>.92){x=cos(a);y=.39+.28*sin(a);color=gold}
    }else if(type==='saturn'){
      const ring=part>.44,r=ring?(part<.78?.56+.22*u:.87+.15*u):.46*sqrt(1-v*v);
      const X=cos(a)*r,Y=(ring?0:.394*v)+sin(a)*r*.315;
      z=sin(a)*r*.95-(ring?0:.414*v*.315);
      x=X*cos(.4)+Y*sin(.4);y=Y*cos(.4)-X*sin(.4);
      color=ring?(part<.78?gold:planet(.5+.5*u)):planet(.35+.32*v+.06*sin(v*40));
    }else if(type==='butterfly'){
      const side=i%2?1:-1,upper=part<.55,path=upper?forewing:hindwing;
      const s=i%7?rand():(Math.floor(rand()*9)+.5)/9,t=s*(path.length-1),r=i%3?sqrt(u):1;
      x=side*r*wingCurve(path,t,0);y=-r*wingCurve(path,t,1);
      if(!upper)y+=r*.22*exp(-(((s-.61)/.035)**2));
      z=.115*sin(PI*r)+r*.055*cos(PI*s);color=wing(r*r);
      if(part>.9){x=side*(part>.97?.15*u*u:.024*rand());y=part>.97?-.2-.2*u:v*.31;color=gold}
    }else if(type==='galaxy'){
      const r=part<.16?.215*sqrt(u):.1+.95*u;
      const angle=i%5*tau/5+1.98*Math.log(r)+v*.19;
      x=r*cos(angle);y=r*sin(angle);z=.2*v;color=spiral(r);
    }else if(type==='willow'){
      const branch=i%84,t=branch*2.4,r=(.36+.68*Math.abs(sin(branch*27)))*(.73+.27*u);
      x=cos(t)*r+.012*v;y=sin(t)*r-.25+.09*(1-u);color=willowTint((r-.25)*1.3);
    }else if(type==='double'||type==='child'){
      color=(type==='double'?parentTint:childTint)(sqrt(1-v*v));
    }else if(type==='starburst'){
      const r=part<.72?(.12+.98*u):sqrt(u)*.58;
      const t=part<.72?i%4*PI/2+v*.21*(1-r):a;
      x=r*cos(t);y=r*sin(t);color=ray(r);
    }
    return {x,y,z,color};
  }
  function launchAt(x,y,type=types[Math.floor(rand()*8)],delay=0,duration=.55+rand()*.23){
    if(rockets.length<28)rockets.push({x,y,type:aliases[type]||type,age:-delay,
      sx:x+(rand()-.5)*w*.24,duration});
  }
  function burstSalvo(count=5){
    const order=['doubleHeart','lotus','butterfly','saturn','willow','galaxy','double','starburst'];
    for(let i=0;i<count;i++)launchAt(w*(.09+.82*(i+.5)/count),h*(i%2?.43:.24),order[i%8],i*.155);
  }
  const cap=()=>w<680?6500:9000;
  function trim(){
    let used=words.reduce((sum,p)=>sum+p.points.length,permanent?.points.length||0);
    while(used>cap()&&words.length)used-=words.shift().points.length;
    if(sparks.length+used>cap())sparks.splice(0,sparks.length+used-cap());
  }
  function explode({x,y,type,text,size:childSize}){
    const willow=type==='willow',child=type==='child',word=type==='word';
    const base=word||willow||type==='lotus'?gold:type==='doubleHeart'?pink:
      type==='galaxy'||type==='saturn'?ice:colors[Math.floor(rand()*colors.length)];
    const size=childSize||Math.min(w*.285,h*.235)*(word?.72:1+rand()*.18);
    const n=word?186:child?66:w<680?540+Math.floor(rand()*(slow>8?36:111)):650+Math.floor(rand()*(slow>8?55:211));
    lights.push({x,y,base,age:0,size});
    if(!child)NY2027Audio.playFireworkBoom(word?1.15:mode==='idle'?.36:mode==='reading'?.62:.8,type);
    const halo=child?10:w<680?62:104;
    for(let i=0;i<halo;i++){
      const a=tau*(i+rand())/halo,r=size*(.91+rand()*.29),color=crystal[i%4];
      sparks.push({x,y,type:'halo',dx:cos(a)*r,dy:sin(a)*r*.89,img:sprite(color,'dust'),
        color,age:0,life:.68+rand()*.72,phase:tau*rand(),r:1.6+rand()*1.28,trail:i%3===0});
    }
    if(word){
      words.push(rasterizeText(text,x,y));
      if(words.length>4)words.shift();
    }
    if(type==='double'){
      const count=8+Math.floor(rand()*3);
      for(let j=0;j<count;j++){
        const a=j*tau/count;
        rockets.push({x:x+cos(a)*size*.84,y:y+sin(a)*size*.84,type:'child',age:-.42,size:size*.34});
      }
    }
    for(let i=0;i<n;i++){
      const p=shape(type,i,n,base);
      if(word){const a=tau*i/n;p.x=cos(a);p.y=sin(a)*.7;p.color=i%2?gold:pink}
      const scale=size*(1+.09*p.z);
      sparks.push({x,y,type,dx:p.x*scale,dy:p.y*scale,img:sprite(p.color,'dust'),color:p.color,
        age:0,life:willow?3.3+rand()*.92:child||word?.65+rand()*.52:1.55+rand()*.76,
        phase:rand()*tau,r:1.6+rand()*1.28,twinkle:i%13===0,trail:i%4===0||willow&&i%2===0,
        crack:type==='starburst'&&i%8===0});
    }
    trim();
  }
  function drawSparks(dt){
    for(let i=sparks.length-1;i>=0;i--){
      const p=sparks[i],t=p.age+=dt,u=t/p.life;
      if(u>=1){sparks[i]=sparks[sparks.length-1];sparks.pop();continue}
      const willow=p.type==='willow',k=1-exp(-(willow?2.1:3.9)*t);
      let dx=p.dx,dy=p.dy;
      if(p.type==='galaxy'){
        const a=t*.83;
        dx=p.dx*cos(a)-p.dy*sin(a);dy=(p.dx*sin(a)+p.dy*cos(a))*.72-.23*dx;
      }else if(p.type==='butterfly')dx*=.88+.12*sin(7*t);
      const x=p.x+dx*k+sin(p.phase)*u**4*26,y=p.y+dy*k+t*t*(willow?h*.024:9);
      if(p.crack&&u>.7){
        p.crack=false;
        for(let j=0;j<3&&sparks.length<cap();j++){
          const a=rand()*tau;
          sparks.push({...p,x,y,px:x,py:y,dx:cos(a)*34,dy:sin(a)*34,age:0,life:.25+rand()*.27,img:sprite(white,'dust')});
        }
      }
      const alpha=(1-u**3)*(.73+.26*sin(p.phase+t*13));
      if(y<h*.84&&x>0&&x<w&&y>0){
        if(p.trail&&p.px!==undefined&&(willow||t<.72))
          line(b,x,y,p.px,p.py,p.color,.45+.30*p.phase/tau,alpha*(willow?.68:.46));
        gem(p.img,x,y,p.r,alpha);
        if((p.type==='halo'||p.twinkle)&&alpha>.91&&t>.12)
          diamond(m,x,y,p.r*1.08,.76*alpha**9);
      }
      p.px=x;p.py=y;
    }
    m.globalAlpha=1;trim();
  }
  const crystal=['#fffdf6','#ffdfaa','#c6efff','#ffd1e1'];
  function diamond(c,x,y,r,a){
    line(c,x-r,y,x+r,y,'#fffaf0',.65,a);
    line(c,x,y-r*1.42,x,y+r*1.42,'#ffffff',.72,a);
  }
  function drawGrain(c,x,y,z,a,flare,mist,density=1){
    const radius=.9+.9*z*density;
    c.globalAlpha=clamp(a*(mist?.24:1));
    c.fillStyle=crystal[z<.35?0:z<.72?1:z<.88?2:3];
    c.beginPath();c.arc(x,y,radius,0,tau);c.fill();
    if(flare&&a>.74)diamond(c,x,y,3+radius*1.7,a**7);
  }
  function rasterizeText(text,x=w/2,y=h*.43){
    const chars=Array.from(text.trim()),mid=Math.ceil(chars.length/2);
    const rows=chars.length>10?[chars.slice(0,mid),chars.slice(mid)]:[chars];
    const gap=14,el=tile(32+Math.max(...rows.map(row=>row.length))*204,220*rows.length);
    const c=el.getContext('2d',{willReadFrequently:true});
    c.font='400 176px "KaiTi", "STKaiti", "Noto Serif SC", "STSong", "SimSun", serif';
    c.textBaseline='middle';c.textAlign='center';
    rows.forEach((row,j)=>{
      const widths=row.map(ch=>c.measureText(ch).width);
      let pen=(el.width-widths.reduce((a,b)=>a+b,0)-gap*(row.length-1))/2;
      row.forEach((ch,i)=>{
        c.fillText(ch,pen+widths[i]/2,110+j*220);
        pen+=widths[i]+gap;
      });
    });
    const stride=el.width,data=c.getImageData(0,0,stride,el.height).data;
    const edges=[],inside=[],ink=i=>data[4*i+3]>=96;
    let left=stride,right=0,top=el.height,bottom=0;
    for(let j=1;j<el.height-1;j++)for(let i=1;i<stride-1;i++){
      const k=j*stride+i;
      if(!ink(k))continue;
      left=Math.min(left,i);right=Math.max(right,i);top=Math.min(top,j);bottom=Math.max(bottom,j);
      (ink(k-1)&&ink(k+1)&&ink(k-stride)&&ink(k+stride)?inside:edges).push(k);
    }
    const width=Math.max(1,right-left),points=[];
    const span=Math.min(w*.87,h*1.05,width*.82);
    const count=Math.min(1680,Math.round(470+span*1.27),Math.floor(edges.length/.75));
    const contour=Math.round(count*.75);
    // Stratify along the scan and let a few interior samples drift past the contour.
    function scatter(pool,n,edge){
      for(let i=0;i<n&&pool.length;i++){
        const k=pool[Math.floor((i+.18+.64*rand())*pool.length/n)];
        const a=tau*rand(),mist=!edge&&i%6===0;
        const pos=mist?edges[Math.floor(rand()*edges.length)]:k;
        const u=pos%stride-(left+right)/2,v=Math.floor(pos/stride)-(top+bottom)/2;
        points.push([(u+(mist?cos(a)*10:0))/width,(v+(mist?sin(a)*10:0))/width,
          rand(),a,edge,edge&&rand()<.06,mist]);
      }
    }
    scatter(edges,contour,true);scatter(inside,count-contour,false);
    return {points,width,x:x/w,y:y/h,age:0};
  }
  function sample(text){return rasterizeText(text).points}
  function launchWordFirework(text,x,y,fromLantern=false){
    if(!text?.trim())return;
    // A released lantern is already at the detonation point.
    if(fromLantern){explode({type:'word',x,y,text});return}
    const i=slot++%3;
    x=x??w*[.5,.42,.58][i];y=y??h*[.17,.36,.55][i];
    if(rockets.filter(p=>p.text).length>=3)return;
    rockets.push({x,y,text,type:'word',age:0,sx:w*.5+(x-w*.5)*.4,duration:.7});
  }
  function drawText(p,dt,fixed=false){
    const t=p.age+=dt,fall=fixed?0:Math.max(0,t-2.52);
    const k=1-clamp(t/(fixed?1.18:.42)),scale=Math.min(w*.87,h*1.05,p.width*.82);
    const X=Math.max(scale/2+8,Math.min(w-scale/2-8,p.x*w)),Y=p.y*h;
    m.save();m.globalCompositeOperation="source-over";
    const alpha=(fixed&&(lamps.some(l=>l.hero)||words.length)?.15:1)*clamp(1-fall/1.65);
    const density=.28+.72*clamp((scale-340)/540);
    for(const [u,v,z,a,,flare,mist] of p.points){
      const fly=fixed?k**3:k*k,drift=fall*(16+z*36);
      const x=X+u*scale*(1-fly)+cos(a)*(sin(PI*fly)*scale*.18+drift)+fall*15;
      const y=Y+v*scale*(1-fly)+sin(a)*(sin(PI*fly)*scale*.24+drift)+fall**2*(33+z*77);
      const blink=.76+.24*sin(t*6+a);
      drawGrain(m,x,y,z,alpha*blink,flare,mist,density);
    }
    m.restore();
  }
  function reflect(x,width,color,t,alpha,rows){
    m.fillStyle=color;
    for(let j=0;j<rows;j++){
      const u=j/rows,phase=j*73+x*.015+t*2.3;
      const length=width*(.12+.35*u)*(.75+.4*sin(phase));
      m.globalAlpha=clamp(alpha*(1-u*.72)*(.62+.35*sin(phase*1.4)));
      m.fillRect(x+width*(.09+.22*u)*sin(phase)-length/2,h*(.84+.16*u),length,1+u*1.5);
    }
    m.globalAlpha=1;
  }
  // Bake the rice paper and curved ribs once. Flame, tilt and reflection stay live.
  function paper(text){
    const el=tile(300,360),c=el.getContext('2d');
    c.translate(150,180);c.scale(2,2);
    c.beginPath();c.moveTo(-46,69);
    c.bezierCurveTo(-58,32,-72,-55,-49,-70);
    c.bezierCurveTo(-26,-86,26,-86,49,-70);
    c.bezierCurveTo(72,-55,58,32,46,69);
    c.quadraticCurveTo(0,81,-46,69);c.closePath();
    const g=c.createRadialGradient(0,38,1,0,20,101);
    ['#fffde0','#ffe477','#ff9c31','#f34a19','#9e2015'].forEach((v,i)=>g.addColorStop(i/4,v));
    c.fillStyle=g;c.fill();c.strokeStyle='#ffbc66';c.stroke();
    c.save();c.clip();c.strokeStyle='#8c290e4a';c.lineWidth=.85;
    for(let i=-3;i<=3;i++){
      c.beginPath();c.moveTo(i*15,-83);c.quadraticCurveTo(i*24,-29,i*14,74);c.stroke();
    }
    for(let j=-68;j<72;j+=7){
      c.beginPath();c.moveTo(-63,j);c.quadraticCurveTo(0,j+12,63,j);c.strokeStyle='#ffefd326';c.stroke();
    }
    c.restore();
    c.beginPath();c.ellipse(0,69,46,7,0,0,tau);c.fillStyle='#7d2b11';c.fill();
    c.lineWidth=2;c.strokeStyle='#501608';c.stroke();
    c.fillStyle='#78210e';c.font='bold 18px SimSun, serif';c.textAlign='center';
    const rows=text.match(/.{1,5}/gu)||[];
    rows.forEach((row,i)=>c.fillText(row,0,2+22*(i-(rows.length-1)/2),96));
    return el;
  }
  let plain;
  function launchLanternSea(count=22,heroWishText=''){
    plain??=paper('');
    lamps.length=0;
    for(let i=0;i<count;i++){
      const hero=i===count-1,layer=hero?2:i<count*.55?0:1;
      const u=(i*.618034+.09)%1;
      lamps.push({hero,layer,text:hero?heroWishText:'',img:hero&&heroWishText?paper(heroWishText):plain,
        age:0,phase:tau*rand(),x:hero?.5:.04+.92*u,y:hero?.785:.56+rand()*.26,
        speed:.045+rand()*.095,scale:hero?1:layer?.19+rand()*.22:.045+rand()*.09});
    }
  }
  function lantern(l,t){
    const a=l.age,phase=l.phase+a*1.27;
    const y=h*(l.y-a*(l.hero?.101:l.speed)),x=w*l.x+sin(phase)*Math.min(20,w*.042);
    if(l.hero&&a>=4.8&&l.text){
      launchWordFirework(l.text,x,y,true);
      return false;
    }
    if(y< -110)return false;
    const s=l.scale*Math.min(1,w/390)*(1-.035*Math.min(12,a));
    const f=.85+.09*sin(t*13+l.phase)+.06*sin(t*21);
    const alpha=clamp(a*2.8)*(l.layer?1:.74);
    reflect(x,Math.max(13,s*142),'#ffad46',t,alpha*f*(l.layer?.77:.33),l.hero?68:28);
    m.save();m.translate(x,y);m.rotate(.09*sin(phase));m.scale(s,s);
    glow(m,'#ff6723',0,16,226,alpha*f*.53);glow(m,'#ffae33',0,32,112,alpha*f*.7);
    m.globalCompositeOperation='source-over';m.globalAlpha=alpha*.97;
    m.drawImage(l.img,-75,-90,150,180);
    m.globalCompositeOperation='lighter';
    glow(m,'#ffac36',0,55,48,alpha*f);
    m.globalAlpha=alpha;m.fillStyle='#fffac7';m.beginPath();m.moveTo(sin(phase*8)*4,66-27*f);
    m.bezierCurveTo(21,78,-19,78,sin(phase*8)*4,66-27*f);m.fill();
    for(let j=0;j<9;j++){
      const u=(a*.63+j*.112)%1;
      gem(sprite(gold,true),sin(j*43+phase)*(15+42*u),72+102*u,4,alpha*(1-u));
    }
    m.restore();return true;
  }
  let sequence=0,readingIndex=0;
  const quietShapes=['doubleHeart','butterfly','lotus','willow'];
  function schedule(t){
    if(mode==='reading'){
      const i=readingIndex++,side=i%2,high=i%3===2;
      const margin=Math.max(.054,(w-660)/(4*w));
      const x=high?.28+rand()*.44:side?1-margin:margin;
      const y=high?Math.min(.09,38/h):.15+rand()*.31;
      launchAt(w*x,h*y,quietShapes[i%4],0,.64);
      next=t+1.32+rand()*.54;
    }else if(mode==='show'||mode==='finale'){
      const n=rand()<(mode==='finale'?.68:.43)?3:2;
      const high=rand()<.5?1:0;
      for(let i=0;i<n;i++){
        const x=(i+.37+rand()*.26)/n,y=(i%2===high?.16:.39)+rand()*.1;
        launchAt(w*x,h*y,types[sequence++%types.length],i*.065);
      }
      next=t+(mode==='finale'?.78:1.03)+rand()*.29;
    }else{
      launchAt(w*(rand()<.5?.08+rand()*.2:.72+rand()*.2),h*(.16+rand()*.34));
      next=t+3+rand()*1.4;
    }
  }
  // Logarithmic tidal arms on a tilted lake plane. Cache the static polar samples.
  const disc=Array.from({length:1850},(_,i)=>{
    const r=.025+.975*rand(),a=i%3*tau/3+2.9*Math.log(r)+(rand()+rand()-1)*.65;
    return {x:r*cos(a),z:r*sin(a),j:rand()-.5,p:rand()*tau,s:.44+rand()**3*.94};
  });
  function lakeDisc(t){
    const radius=Math.min(w*.49,h*.57),depth=Math.min(h*.072,radius*.24);
    const C=cos(.19*t),S=sin(.19*t);
    m.save();m.translate(w/2,h*.913);
    m.save();m.scale(1,depth/radius);
    glow(m,gold,0,0,radius*.63,.21);
    glow(m,white,0,0,radius*.15,.45);m.restore();
    for(let i=0;i<(w<680?980:disc.length);i++){
      const p=disc[i],z=p.x*S+p.z*C,k=1/(1-.19*z);
      const x=(p.x*C-p.z*S)*radius*k,y=(z+p.j*.13)*depth*k;
      m.globalAlpha=(.56+.29*sin(t*2+p.p))*k;
      m.fillStyle=i%3?white:gold;m.fillRect(x,y,p.s*k,p.s*k);
      if(i%53===0)diamond(m,x,y,p.s*2,.4+.32*sin(p.p+t*3));
    }
    m.restore();
  }
  function frame(ms){
    requestAnimationFrame(frame);
    const t=ms/1000,dt=last?Math.max(0,t-last):0;last=t;
    drawTrail(t);
    if(mode==='portal')return;
    slow=Math.max(0,Math.min(24,slow+(dt>.023?2:-1)));
    m.clearRect(0,0,w,h);m.globalCompositeOperation='lighter';sky(t);
    if(mode==='show'||mode==='finale')lakeDisc(t);
    b.globalCompositeOperation='destination-out';b.fillStyle='rgba(0,0,0,'+(1-exp(-dt*5.6))+')';
    b.fillRect(0,0,w,h);b.globalCompositeOperation='lighter';
    if(t>=next&&(!lamps.length||mode==='reading'))schedule(t);
    for(let i=rockets.length-1;i>=0;i--){
      const p=rockets[i];p.age+=dt;
      if(p.age<0)continue;
      if(!p.duration||p.age>=p.duration){rockets.splice(i,1);explode(p);continue}
      const k=p.age/p.duration,x=p.sx+(p.x-p.sx)*k,y=p.y+(.84*h-p.y)*(1-k)**1.55;
      line(b,x,y,p.px??x,p.py??y,gold,p.text?3:1.12,.95);p.px=x;p.py=y;
      if(p.text)for(let j=0;j<52;j++){
        const u=j/52;
        gem(sprite(gold,true),x+(rand()-.5)*u*24,y+u*Math.min(h*.24,.84*h-y),5,1-u);
      }
      glow(m,gold,x,y,p.text?32:12);gem(sprite(white,true),x,y,8,1);
    }
    drawSparks(dt);
    for(let i=lights.length-1;i>=0;i--){
      const l=lights[i],a=exp(-2.7*(l.age+=dt));
      if(l.age>2.25){lights.splice(i,1);continue}
      glow(m,l.base,l.x,l.y,l.size*1.68,a*.32);
      reflect(l.x,l.size*1.35,l.base,t,sqrt(a),78);
    }
    if(permanent)drawText(permanent,dt,true);
    for(let i=0;i<lamps.length;){
      lamps[i].age+=dt;
      if(!lantern(lamps[i],t))lamps.splice(i,1);else i++;
    }
    for(let i=words.length-1;i>=0;i--){
      drawText(words[i],dt);if(words[i].age>4.17)words.splice(i,1);
    }
  }
  function init(trails,main){
    b=trails.getContext('2d');m=main.getContext('2d');
    if(document.body){
      const el=tile(1);
      el.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1000';
      el.setAttribute('aria-hidden','true');
      document.body.append(el);overlay=el.getContext('2d');
    }
    resize();
    addEventListener('pointermove',sprinkle,{passive:true,capture:true});
    addEventListener('resize',resize);requestAnimationFrame(frame);
  }
  return {init,glow,stardust,drawGrain,sample,launchAt,burstSalvo,launchWordFirework,launchLanternSea,
    setIntensity(value){
      mode=value;next=['portal','scripted'].includes(value)?Infinity:last+1.85;
      if(value==='reading'){readingIndex=0;next=last+.32;nextLamp=last}
      if(value==='portal'){
        for(const list of [sparks,words,rockets,lights,lamps])list.length=0;
        for(const c of [m,b])c.clearRect(0,0,w,h);
      }
    },
    showParticleText(text){permanent=rasterizeText(text,w/2,h*.47);trim()},
    clearParticleText(){permanent=null;words.length=0;lamps.length=0;
      for(let i=rockets.length-1;i>=0;i--)if(rockets[i].text)rockets.splice(i,1);
    },
    launchLantern(text){launchLanternSea(7,text)}
  };
})();
