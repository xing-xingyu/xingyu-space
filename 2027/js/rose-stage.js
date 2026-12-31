window.NY2027Rose = (() => {
  'use strict';
  const {sin,cos,PI,random:rand,sqrt}=Math, tau=2*PI, golden=PI*(3-sqrt(5));
  const ease=(t,a,b)=>{
    const k=Math.min(1,Math.max(0,(t-a)/(b-a)));
    return k*k*(3-2*k);
  };
  let canvas,raf,model;
  function stop(){
    cancelAnimationFrame(raf);
    if(canvas){canvas.hidden=true;canvas.style.opacity='';canvas=null}
  }
  function sprite(color,haze=false){
    const el=document.createElement('canvas'),r=haze?128:16;
    el.width=el.height=r*2;
    const c=el.getContext('2d'),g=c.createRadialGradient(r,r,0,r,r,r);
    g.addColorStop(0,haze?color:'#fffdf2');
    g.addColorStop(haze?.32:.16,haze?color+'70':color);
    g.addColorStop(haze?.65:.33,haze?color+'22':color+'69');
    g.addColorStop(1,color+'00');
    c.fillStyle=g;c.fillRect(0,0,r*2,r*2);
    return el;
  }
  function build(){
    const [blue,indigo,violet,purple,pink,gold,ice,mint]=
      ['#5299ff','#788aff','#a082ff','#d28cff','#ff7eb6','#ffe49e','#9bdeff','#7effdc'].map(v=>sprite(v));
    const tones=[blue,indigo,violet,purple,pink];
    const points=(n,geometry)=>Array.from({length:n},(_,i)=>({
      phase:rand()*tau,size:1.35+rand()**2*2.05,flash:rand()<.027,
      wind:rand(),fall:rand(),...geometry(i)
    }));
    const rings=points(600,i=>({layer:i%3,a:i*tau/600+(rand()-.5)*.022,
      r:48+42*(i%3)+3*(rand()-.5),img:i%3===1||rand()<.28?ice:gold}));
    const stem=points(700,i=>({u:i/700,a:i*golden,r:1+rand()*2.4,
      img:i%11===0?gold:i%4?blue:mint}));
    const leaves=points(500,i=>{
      const side=i%2?1:-1,u=rand(),vein=i%5===0;
      const v=vein?0:(i%3?rand():1)*(rand()<.5?1:-1);
      const s=u+.13*Math.abs(v)*(1-u);
      return {side,u:s,v:v*sin(PI*s)**.8,img:vein?gold:i%3?blue:ice};
    });
    // Each petal is a cupped polar patch. Its lip rolls back independently
    // of the base, with increasing reach towards the outer whorl.
    const petals=[];
    for(let layer=0;layer<4;layer++){
      const n=5+layer;
      for(let j=0;j<n;j++){
        const angle=petals.length*golden,reach=(21+layer*28)*(1+.05*sin(angle*4));
        const rimCount=34+layer*14;
        const dust=points(112+layer*32,i=>{
          const rim=i<rimCount,u=rim?2*i/(rimCount-1)-1:2*rand()-1;
          const v=rim?1:sqrt(rand()),edge=u*u;
          const a=u*(4.5/n)*(.66+.34*v)+.66*(1-v);
          const lip=v**4,fold=sin(v*PI);
          const radius=reach*(.13+.87*v)*(1-.32*edge+.13*u+.035*sin(7*u+angle)*lip);
          const height=74-8*layer+5*sin(angle*3)-16*edge+6*u+3*cos(5*u+angle);
          const shade=Math.floor(4.99*Math.min(1,.47*v+.27*(1-layer/3)+.18*u+.22*rand()));
          return {v,rim,ca:cos(a),sa:sin(a),radius,
            budR:(8+layer*6)*(v+.44*fold-.41*lip)*(1-.18*edge),
            budH:v*(86-13*edge-3*layer),openH:v*height+fold*(17+4*layer)-lip*layer*4,
            img:rim?gold:tones[Math.max(0,shade)]};
        });
        petals.push({layer,angle,dust});
      }
    }
    const orbit=points(500,i=>{
      const r=76+rand()*180;
      return {r,a:Math.log(r)*3.4+i%2*PI+(rand()-.5)*.6,z:(rand()-.5)*34,img:i%5?ice:gold};
    });
    return {rings,stem,leaves,petals,orbit,ice,gold,sky:sprite('#314995',true),
      amber:sprite('#ffad54',true),mist:sprite('#647cff',true)};
  }
  const bend=u=>14*sin(u*tau)*sin(u*PI);
  function run(el,onComplete){
    stop();canvas=el;el.hidden=false;
    const {rings,stem,leaves,petals,orbit,ice,gold,sky,amber,mist}=model||(model=build());
    const c=el.getContext('2d'),start=performance.now();
    let w,h,t,wind,chimed=false,scale,length;
    function glow(img,x,y,r,a){
      c.globalAlpha=Math.min(1,a);
      c.drawImage(img,x-r,y-r,2*r,2*r);
    }
    function glint(x,y,r,a){
      glow(ice,x,y,r*1.5,a*.5);
      c.globalAlpha=a;c.fillStyle='#fff8df';
      c.fillRect(x-.36,y-r,.72,2*r);c.fillRect(x-r*.72,y-.36,1.44*r,.72);
    }
    function dot(p,x,y,z,alpha){
      const q=720/(720-z),blink=sin(t*5+p.phase);
      x*=q;y*=q;
      if(wind){
        const k=wind*(.4+.85*p.wind);
        x+=k*((p.wind-.34)*w/scale+22*blink);
        y+=k*(k*.65-p.fall)*h/scale;
      }
      const a=Math.min(1,alpha*(.77+.23*blink));
      glow(p.img,x,y,p.size*q,a);
      if(p.flash&&blink>.91)glint(x,y,3+p.size*1.7,a*blink**20);
    }
    function draw(now){
      t=Math.max(0,(now-start)/1000);
      if(t>=5.8){stop();onComplete();return}
      if(w!==innerWidth||h!==innerHeight){
        w=innerWidth;h=innerHeight;
        const d=Math.min(devicePixelRatio,2);
        el.width=w*d;el.height=h*d;c.setTransform(d,0,0,d,0,0);
      }
      const grow=ease(t,1,2.4),bud=ease(t,2.4,3.33),bloom=ease(t,3,4.95);
      wind=ease(t,5.05,5.8);
      el.style.opacity=ease(t,0,.2)*(1-ease(t,5.44,5.8));
      scale=Math.min(w/302,h/510);
      length=h*.35/scale;
      c.save();c.fillStyle='#030511';c.fillRect(0,0,w,h);
      c.translate(w/2,h*.755);c.scale(scale,scale);
      c.globalCompositeOperation='lighter';
      glow(sky,0,-length,270,.48);
      c.save();c.scale(1,.27);glow(sky,0,0,224,.95);
      for(const p of rings){
        const k=ease(t,p.layer*.13,.68+p.layer*.14),a=p.a+t*(.36-.08*p.layer);
        const r=p.r*k*(1+.05*sin(t*3-p.layer));
        dot(p,r*cos(a),r*sin(a),r*sin(a),k*.91);
      }
      c.restore();
      glow(amber,0,0,32+6*sin(t*8),.96*(1-wind));
      const tip=bend(grow),top=-length*grow;
      for(const p of stem){
        if(p.u>grow)break;
        const a=p.a+p.u*18+t;
        dot(p,bend(p.u)+cos(a)*p.r,-length*p.u,sin(a)*p.r,.94);
      }
      for(const p of leaves){
        const base=p.side>0?.59:.32,k=ease(grow,base,base+.4);
        if(p.u>k)continue;
        const v=p.v*k;
        dot(p,bend(base)+p.side*(84*p.u-7*v),-base*length-36*p.u-15*v-8*sin(PI*p.u),
          14*sin(PI*p.u)+12*v-9*v*v,.95);
      }
      glow(mist,tip,top,26,(1-bud)*.95);
      glint(tip,top,11+3*sin(9*t),1-bud);
      c.translate(0,-length);
      if(bud){
        const turn=t*.29,tilt=.29+.57*bloom,ct=cos(tilt),st=sin(tilt);
        glow(mist,0,-42,138*bud,.42*(1-wind));
        for(const p of orbit){
          const a=p.a+t*.52,x=p.r*cos(a);
          dot(p,x,-45+p.r*.38*sin(a)-.32*x+p.z,p.r*.36*sin(a),bud*.68);
        }
        for(const {angle,layer,dust} of petals){
          const open=ease(t,2.85+layer*.28,4.03+layer*.3);
          const a=angle+turn+.18*open,ca=cos(a),sa=sin(a);
          for(const p of dust){
            const visible=ease(bud,p.v*.76,p.v*.76+.24);
            if(!visible)continue;
            const r=(p.budR+(p.radius-p.budR)*open)*(.5+.5*bud);
            const height=(p.budH+(p.openH-p.budH)*open)*bud;
            const x=r*(ca*p.ca-sa*p.sa),z=r*(sa*p.ca+ca*p.sa);
            dot(p,x,z*st-height*ct,z*ct+height*st,
              visible*(p.rim?1:.83)*(.82+.18*sa));
          }
        }
        const core=ease(t,3.4,4.55)*(1-wind);
        glow(amber,0,-67*ct,31,core);glint(0,-67*ct,11,core);
      }
      c.restore();
      if(!chimed&&t>=3.4){chimed=true;window.NY2027Audio?.playRippleChime?.()}
      raf=requestAnimationFrame(draw);
    }
    raf=requestAnimationFrame(draw);
  }
  return {run,stop};
})();
