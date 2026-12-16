// All shapes are drawn on a low-resolution grid with square pixels.
export class OceanScene {
  constructor(canvas) {
    this.canvas=canvas;
    this.c=canvas.getContext("2d");
    this.t=0;
    this.depth=this.target=0;
    this.mq=matchMedia("(prefers-reduced-motion:reduce)");
    this.mq.addEventListener("change",()=>this.setReducedMotion(this.manual));
    this.size=()=>{
      const scale=Math.max(2,Math.round(innerHeight/285),Math.ceil(innerWidth/640));
      canvas.width=Math.ceil(innerWidth/scale);
      canvas.height=Math.ceil(innerHeight/scale);
      this.draw();
    };
    this.size();
    window.addEventListener("resize",this.size);
    this.setReducedMotion(false);
    let last=0;
    const frame=now=>{
      if(!document.hidden&&!this.still&&now-last>=45){
        this.t+=Math.min(.1,(now-last)/1000);
        this.depth+=(this.target-this.depth)*.12;
        last=now; this.draw();
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  setReducedMotion(flag){
    this.manual=flag; this.still=flag||this.mq.matches;
    if(this.still){this.depth=this.target;this.draw();}
  }
  setDepth(d){
    this.target=d;
    if(this.still){this.depth=d;this.draw();}
  }
  draw(){
    const c=this.c,w=this.canvas.width,h=this.canvas.height,t=this.t,d=this.depth;
    const home=document.body.dataset.view==="home"||!document.body.dataset.view;
    const playing=document.body.dataset.view==="game";
    const y=home?Math.round(h*.425):playing?Math.max(0,Math.round(h*(.42-d*2.75))):0;
    const rect=(x,y,a,b,col)=>{c.fillStyle=col;c.fillRect(Math.floor(x),Math.floor(y),Math.floor(a),Math.floor(b))};
    const dot=(x,y,r,col)=>{
      for(let j=-r;j<=r;j++){
        let v=Math.round(Math.sqrt(r*r-j*j));rect(x-v,y+j,2*v+1,1,col);
      }
    };
    const fill=(start,end,colors)=>{
      const grad=c.createLinearGradient(0,start,0,end);
      colors.forEach((col,i)=>grad.addColorStop(i/(colors.length-1),col));
      rect(0,start,w,end-start,grad);
    };
    const rand=i=>((Math.sin(i*47.32+2)*83472)%1+1)%1;
    if(y){
      fill(0,y,["#399ee7","#7cdafa","#ffefbe"]);
      const sx=w*.81,sy=y*.49;
      for(let i=4;i>0;i--)dot(sx,sy,14+i*4,"#fff6bb30");
      dot(sx,sy,14,"#fff9cc");
      for(let i=0;i<11;i++){
        let x=((i*113+t*(i%3+1)*.36)%(w+85))-40;
        const cy=(.16+rand(i)*.72)*y;
        let s=i%3+1;
        c.globalAlpha=.38+rand(i+1)*.55;
        rect(x-13*s,cy,27*s,s,"#c0efff");
        for(const [a,b,u,v] of [[-14,-1,26,1],[-10,-3,18,2],[-6,-5,7,3],[-4,-6,4,1],[3,-4,4,3],[14,-1,3,1],[-19,1,5,1]])
          rect(x+a*s,cy+b*s,u*s,v*s,"#fffef0");
        c.globalAlpha=1;
      }
      for(let side=0;side<2;side++){
        c.save(); if(side){c.translate(w,0);c.scale(-1,1)}
        for(let l=0;l<3;l++){
          const len=w*(.34-l*.08);
          for(let x=0;x<len;x+=2){
            let v=Math.round((1-x/len)*(11+6*l+Math.sin(x*.13+side+l)*4+Math.cos(x*.33)*1.5));
            rect(x,y-v,2,v,["#8cc8d1","#539bb1","#296587"][l]);
            if(l===2&&v>3)rect(x,y-v-1,2,2,"#258b8d");
          }
        }
        c.restore();
      }
      const lx=Math.floor(w*.092),ly=y-14;
      rect(lx-2,ly-15,6,18,"#fff4dc");rect(lx+2,ly-15,2,18,"#efc1aa");
      rect(lx-2,ly-8,6,4,"#ed5653");rect(lx-3,ly-15,8,2,"#173553");
      rect(lx-1,ly-19,4,4,"#fff6a8");rect(lx-2,ly-19,1,4,"#173553");rect(lx+3,ly-19,1,4,"#173553");
      rect(lx-3,ly-20,8,2,"#e85352");rect(lx-1,ly-22,4,2,"#e85352");rect(lx,ly-24,1,2,"#173553");
      const bx=w*.79,by=y+Math.round(Math.sin(t*2))-2;
      rect(bx,by-15,1,16,"#274472");
      for(let j=0;j<12;j++)rect(bx-Math.ceil(j*.7),by-14+j,Math.ceil(j*.7),1,"#fffef1");
      for(let j=1;j<8;j++)rect(bx+2,by-10+j,j,1,"#ff765b");
      rect(bx-11,by,22,2,"#613a50");rect(bx-9,by+2,17,1,"#512c54");
      for(let i=0;i<5;i++){
        let x=w*(i<3?.14:.85)+Math.sin(t*.3+i)*9;
        let yy=y*(.24+i*.08)+Math.sin(t+i);
        rect(x,yy,2,1,"#265477");rect(x+2,yy+1,2,1,"#265477");rect(x+4,yy,2,1,"#265477");
      }
    }
    fill(y,h,home?["#20cddc","#038db6","#07528c","#092f61","#071b40"]:["#087fac","#084579","#082957","#071538"]);
    if(!home)rect(0,y,w,h-y,"rgba(2,3,32,"+(.23+d*.65)+")");
    for(let i=0;i<9;i++){
      let x=(i-1)*w/7+Math.sin(t*.32+i)*6;
      let width=4+rand(i+2)*22;
      for(let j=0;j<(h-y)*.77;j+=2){
        c.globalAlpha=.095*(1-j/((h-y)*.77))*(1-d);
        rect(x-j*.34,y+j,width+j*.14,2,"#bdffff");
      }
    }
    c.globalAlpha=1;
    if(y){
      rect(0,y,w,1,"#effff1");
      for(let i=1;i<180;i++){
        let x=rand(i)*w+Math.sin(t*1.8+i)*2;
        let j=Math.floor(rand(i+15)**3*21);
        rect(x,y+j,rand(i+2)*10+2,1,j<4?"#a7fff4":"#9ffff74a");
      }
    }
    for(let i=0;i<90;i++){
      let x=rand(i)*w+Math.sin(t+i)*2;
      let yy=h-((rand(i+6)*h+t*(2+rand(i)*4)+d*h*(2+i%3))%(h-y));
      rect(x,yy,1,1,"#b8fdff70");
      if(i%8===0){rect(x+1,yy-1,2,1,"#b8fdff55");rect(x+3,yy,1,2,"#b8fdff55");rect(x+1,yy+2,2,1,"#b8fdff55");}
    }
    for(let i=0;i<16;i++){
      let x=((rand(i+4)*w+t*(3+i%4))%(w+21))-10;
      let yy=y+((1.23+.58*rand(i*3)-d*1.1)%1)*(h-y)+Math.sin(i+t)*2;
      let col=i%4?"#0225557a":"#47d7db55";
      rect(x,yy,7,3,col);rect(x+2,yy-1,3,5,col);rect(x-2,yy-1,2,2,col);rect(x-2,yy+2,2,2,col);
    }
    for(let side=0;side<2;side++){
      c.save();if(side){c.translate(w,0);c.scale(-1,1)}
      for(let l=0;l<2;l++){
        let col=l?"#03102c":"#08214c";
        for(let x=0;x<w*.52;x+=3){
          let level=(Math.max(0,1-x/(w*.35))**2)*(h*(.21-l*.08)+Math.sin(x*.18+side)*7);
          rect(x,h-3-level,3,level+5,col);
        }
        for(let i=0;i<12;i++){
          let x=rand(i+side*12)*.22*w;
          let stem=(6+rand(i+4)*.16*h)*(1-x/(w*.3));
          let base=h-(Math.max(0,1-x/(w*.35))**2)*h*(.19-l*.08);
          for(let j=0;j<stem;j++){
            const k=x+Math.sin(j*.23+i+t*.5)*1.5;
            rect(k,base-j,2,2,col);
            if(j%6===1){rect(k+(j%12===1?-3:2),base-j-1,3,2,col);rect(k+(j%12===1?-4:4),base-j-3,2,2,col)}
          }
        }
      }
      c.restore();
    }
  }
}
