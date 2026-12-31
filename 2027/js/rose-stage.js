window.NY2027Rose = (() => {
  'use strict';
  const {sin,cos,PI,random}=Math, tau=2*PI;
  const ease=(t,a,b)=>{
    const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return u*u*(3-2*u);
  };
  const dust=Array.from({length:1050},(_,i)=>{
    const r=.18+random()*2.6;
    return {r,a:2.6*Math.log(r)+PI*(i%2)+(random()+random()-1)*.47,
      x:random(),y:random(),p:random()*tau,s:.25+random()**3*1.2};
  });
  let canvas,raf;
  function stop(){
    cancelAnimationFrame(raf);
    if(canvas){canvas.hidden=true;canvas.style.opacity='';canvas=null}
  }
  function gradient(g,...colors){
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function light(c,x,y,r,color,alpha=1){
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=alpha;
    c.fillStyle=gradient(c.createRadialGradient(x,y,0,x,y,r),color,color+'52',color+'13',color+'00');
    c.fillRect(x-r,y-r,2*r,2*r);c.restore();
  }
  function leaf(c,x,y,side,k){
    if(!k)return;
    c.save();c.translate(x,y);c.scale(k*side,k);c.rotate(.32*(1-k));
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(27,-39,48,-54,94,-45);
    c.bezierCurveTo(60,-36,66,4,0,0);
    c.fillStyle=gradient(c.createLinearGradient(30,-47,50,-5),'#91d7ffbe','#325daeeb','#102451df');
    c.fill();c.lineWidth=.65;c.strokeStyle='#acddffe0';c.stroke();c.clip();
    c.strokeStyle='#ffdc9dbf';c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(43,-14,94,-45);c.stroke();
    c.lineWidth=.42;
    for(let j=1;j<10;j++){
      const u=j/11,X=86*u+8*u*u,Y=-28*u-17*u*u;
      c.beginPath();c.moveTo(X,Y);c.quadraticCurveTo(X+7,Y-6,X+12,Y-26);
      c.moveTo(X,Y);c.quadraticCurveTo(X+8,Y+2,X+33,Y-3);c.stroke();
    }
    c.restore();
  }
  function stem(c,k,length){
    // Exact left subcurve of the S-shaped cubic, with a linear vertical parameter.
    const bend=u=>99*u*(1-u)*(1-2*u);
    const x=bend(k),y=-length*k;
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(33*k,y/3,66*k-99*k*k,2*y/3,x,y);
    for(const [width,color] of [[14,'#619cff1c'],[8,'#84bbff47'],[5,'#325ca5'],[2.6,'#86cbff'],[.85,'#fff3cc']]){
      c.lineWidth=width;c.strokeStyle=color;c.stroke();
    }
    leaf(c,bend(.32),-length*.32,-1,ease(k,.32,.78));
    leaf(c,bend(.57),-length*.57,1,ease(k,.57,1));
    light(c,x,y,19,'#a9daff');
  }
  function flower(c,t){
    const bloom=ease(t,2.4,3.36);
    if(!bloom)return;
    c.save();c.scale(bloom,bloom);
    const open=ease(t,3.4,4.5);
    c.rotate(-.15+.14*(t-3.4));c.scale(.63+.37*open,.93);
    light(c,0,0,164,'#699aff',.54);
    // Swept, overlapping rims curl inwards as the cup tightens toward the centre.
    for(let j=0;j<4;j++){
      const n=7-j,k=ease(t,3.4+j*.18,3.99+j*.18);
      const r=[1,.76,.51,.29][j]*(.78+.22*k);
      for(let i=0;i<n;i++){
        const a=i*tau/n+j*1.97+.12*sin(i*9+j)+.35*k;
        c.save();c.rotate(a);
        c.scale(r*(1+.08*sin(5*i+j)),r*(1+.065*cos(i*4+j)));
        const curl=16*(1-k)+5*j;
        c.beginPath();c.moveTo(-14,9);
        c.bezierCurveTo(-53,-7,-77,-59,-43,-86+curl);
        c.bezierCurveTo(-25,-101+curl,-7,-92+curl,12,-99+curl);
        c.bezierCurveTo(45,-111+curl,70,-59,48,-26);
        c.bezierCurveTo(32,-2,3,11,-14,9);
        c.fillStyle=gradient(c.createLinearGradient(-34,-90+curl,24,-5),
          '#729ce8e6',i%2?'#364a9bea':'#344eace8','#192558fa','#65569dc9','#ffcd8cbf');
        c.fill();
        c.save();c.clip();
        light(c,-36,-68+curl,51,'#96caff',.38);
        light(c,27,-32,41,'#ffc078',.24+j*.08);
        c.restore();
        const rim=gradient(c.createLinearGradient(-59,-55,53,-87),
          '#ffce8099','#fff3b9','#ffca7870','#fff8d9','#ffcf89ad');
        c.strokeStyle='#ffca7929';c.lineWidth=3.2;c.stroke();
        c.strokeStyle=rim;c.lineWidth=.78/r**.55;c.stroke();
        c.save();c.clip();
        c.lineWidth=.52;c.strokeStyle='#bbddff30';
        for(let b=-54;b<55;b+=7){
          c.beginPath();c.moveTo(11,2);c.quadraticCurveTo(b-32,-47,b,-105+curl);c.stroke();
        }
        c.restore();
        c.restore();
      }
    }
    c.beginPath();
    for(let i=0;i<90;i++){
      const a=i*.14,r=1+i*.17;
      c.lineTo(r*cos(a),r*sin(a));
    }
    c.strokeStyle='#ffe3a3';c.lineWidth=1;c.stroke();
    light(c,0,0,45,'#ffac50',.82+.16*sin(t*7));
    light(c,0,0,12,'#fff3c8');
    // The enclosing petals hide the spiral until their lips fall away.
    const unfurl=ease(t,3.4,4.12);
    if(unfurl<1){
      for(const side of [-1,1]){
        c.save();c.globalAlpha=1-unfurl;
        c.translate(0,74);c.scale(side,1);c.rotate(unfurl*.94);
        c.beginPath();c.moveTo(0,0);
        c.bezierCurveTo(73,-7,98,-105,16,-145);
        c.bezierCurveTo(48,-100,-78,-120,-60,-55);
        c.quadraticCurveTo(-49,-13,0,0);
        c.fillStyle=gradient(c.createLinearGradient(-49,-110,56,-38),
          '#f5ca8e','#779fe7f5','#3a5cbdee','#263571fa','#101938');
        c.fill();c.strokeStyle='#ffdf9b';c.lineWidth=1.15;c.stroke();
        c.restore();
      }
      light(c,0,-53,49,'#ffc676',1-unfurl);
    }
    c.restore();
  }
  function run(el,onComplete){
    stop();canvas=el;el.hidden=false;
    const c=el.getContext('2d'),start=performance.now();
    let w,h,d,chimed=false;
    function draw(now){
      const t=Math.max(0,(now-start)/1000);
      if(t>=5.6){stop();onComplete();return}
      if(w!==innerWidth||h!==innerHeight){
        w=innerWidth;h=innerHeight;d=Math.min(devicePixelRatio,2);
        el.width=w*d;el.height=h*d;c.setTransform(d,0,0,d,0,0);
      }
      el.style.opacity=ease(t,0,.24)*(1-ease(t,5.14,5.6));
      const zoom=ease(t,2.55,4.05)*(1-ease(t,4.23,5.46));
      const scale=Math.min(w/310,h/535)*(1+.21*zoom);
      const length=h*.394/Math.min(w/310,h/535);
      const root=h*(.755+.125*zoom),grow=ease(t,1,2.4);
      c.fillStyle='#030611';c.fillRect(0,0,w,h);
      c.save();c.translate(w/2,root);c.scale(scale,scale);
      light(c,0,-length*.79,255,'#2b458d',.39);
      c.save();c.scale(1,.26);
      light(c,0,0,346,'#4558a3',.62);
      for(let i=0;i<3;i++){
        const k=ease(t,.18*i,.64+.18*i),r=(62+i*53)*k*(1+.045*sin(t*2-i));
        c.beginPath();c.arc(0,0,r,0,tau);
        c.strokeStyle='#ffda9e29';c.lineWidth=4;c.stroke();
        c.strokeStyle='#ffe2a6a3';c.lineWidth=1;c.stroke();
        light(c,r*cos(t*.55+i*2),r*sin(t*.55+i*2),12,'#ffdb96',k);
      }
      c.restore();
      light(c,0,0,34,'#ffbc76');light(c,0,0,8,'#cceeff');
      const spin=ease(t,2.4,3.55);
      for(let i=0;i<dust.length;i++){
        const p=dust[i],a=p.a+t*.42;
        let x,y;
        if(i<300){x=(p.x-.5)*w/scale;y=(p.y*h-root)/scale+6*sin(t+p.p)}
        else{
          if(!spin)break;
          x=104*p.r*cos(a);y=-length+42*p.r*sin(a)-.29*x+13*cos(p.p);
        }
        c.globalAlpha=(i<300?.62:spin*.84)*(.55+.45*sin(p.p+t*2));
        c.fillStyle=i%3?'#c4ddff':'#ffdb9d';c.fillRect(x,y,p.s,p.s);
        if(i%47===0)light(c,x,y,11,'#8db7ff',.46);
      }
      c.globalAlpha=1;
      stem(c,grow,length);c.translate(0,-length);
      flower(c,t);c.restore();
      if(!chimed&&t>=3.4){chimed=true;window.NY2027Audio?.playRippleChime?.()}
      raf=requestAnimationFrame(draw);
    }
    raf=requestAnimationFrame(draw);
  }
  return {run,stop};
})();
