(async()=>{
const $=s=>document.querySelector(s),TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,sstep=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
THREE.ColorManagement.enabled=false;
const lin=h=>{const n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255].map(v=>Math.pow(v/255,2.2))};
const stage=$('#stage'),cv=$('#gl');

/* ---------- the landscape under the camera: everything below reads these ---------- */
let L=null,T=null,SX=40,SZ=40,BASE=1.9,EX=1.5; // world units; EX = world units per km of height
const kmIn=(l,u,v)=>{const X=clamp(u)*(l.W-1.001),Y=clamp(v)*(l.H-1.001),a=X|0,b=Y|0,p=X-a,q=Y-b,i=b*l.W+a,k=l.km;return(k[i]*(1-p)+k[i+1]*p)*(1-q)+(k[i+l.W]*(1-p)+k[i+l.W+1]*p)*q};
const yAt=(x,z)=>(kmIn(L,x/SX+.5,z/SZ+.5)-BASE)*EX;

/* ---------- renderer ---------- */
const small=Math.min(innerWidth,innerHeight)<600;
let R;try{R=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'})}catch(e){$('#load').textContent='This map needs WebGL. Turn on graphics acceleration in your browser, then reload.';return}
R.outputColorSpace=THREE.LinearSRGBColorSpace;R.autoClear=false;
const PR=Math.min(devicePixelRatio||1,small?1.75:2);R.setPixelRatio(PR);
const cam=new THREE.PerspectiveCamera(34,1,.3,400),scene=new THREE.Scene();
const V=(...a)=>new THREE.Vector3(...a),u=v=>({value:v});

const tex=(d,w,h,f,t,wrap)=>{const x=new THREE.DataTexture(d,w,h,f,t);x.minFilter=x.magFilter=THREE.LinearFilter;x.wrapS=x.wrapT=wrap||THREE.ClampToEdgeWrapping;x.needsUpdate=true;return x};
const tNoise=(()=>{const n=256,o=new Uint8Array(n*n*4),rnd=(x,y,s)=>{const v=Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453;return v-Math.floor(v)};
  const oct=(x,y,c,s)=>{const X=x/n*c,Y=y/n*c,a=X|0,b=Y|0,p=X-a,q=Y-b,P=p*p*(3-2*p),Q=q*q*(3-2*q),g=(i,j)=>rnd((a+i)%c,(b+j)%c,s);return mix(mix(g(0,0),g(1,0),P),mix(g(0,1),g(1,1),P),Q)};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4;let a=0,b=0,w=.5;for(let k=0;k<5;k++){a+=w*oct(x,y,4<<k,k);b+=w*oct(x,y,8<<k,k+20);w/=2}o[i]=clamp((a/.97-.5)*1.5+.5)*255;o[i+1]=clamp((b/.97-.5)*1.5+.5)*255;o[i+3]=255}
  const t=tex(o,n,n,THREE.RGBAFormat,THREE.UnsignedByteType,THREE.RepeatWrapping);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;return t})();

/* ---------- unpacking a landscape, in small bites so nothing stutters ---------- */
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),half=THREE.DataUtils.toHalfFloat,back=THREE.DataUtils.fromHalfFloat;
const packed=(s,l)=>{const u=new Uint16Array(bytes(s).buffer),o=[];for(let i=0;i<u.length;i+=2)o.push([(u[i]/65535-.5)*l.SX,(u[i+1]/65535-.5)*l.SZ]);return o};
async function unpack(d,t,full){
 const W=d.w,H=d.h,n=W*H,raw=new Uint8Array(await new Response(new Blob([bytes(d.height)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
 let t0=performance.now();const rest=async()=>{if(performance.now()-t0>6){await new Promise(r=>setTimeout(r,4));t0=performance.now()}};
 const km=new Float32Array(n),I=new Int32Array(n),HT=new Uint16Array(n*4),l={id:t.id,T:t,D:d,full,W,H,km,SX:d.kmX*t.scale,SZ:d.kmY*t.scale,BASE:t.base,EX:t.ex*t.scale,peak:d.max/1000+.1,ice:t.ice||4.7,steep:1.5/t.ex,edge:t.edge||3.4};
 const b=t.band;if(b){const s=(5.5-2.6)/(b[1]-b[0]);l.band=[s,2.6-b[0]*s]}else l.band=[1,0];
 for(let y=0,i=0;y<H;y++){for(let x=0;x<W;x++,i++){let v=raw[i]|raw[n+i]<<8;v=(v>>>1)^-(v&1);const a=x?I[i-1]:0,b=y?I[i-W]:0;I[i]=(v+(x&&y?a+b-I[i-W-1]:x?a:b))&0xffff;km[i]=I[i]/d.q}if(y%16==0)await rest()}
 for(let y=0,i=0;y<H;y++){for(let x=0;x<W;x++,i++){const k=km[i],hi=half(k),a=x?i-1:i,r=x<W-1?i+1:i,u=y?i-W:i,b=y<H-1?i+W:i;
  HT[i*4]=hi;HT[i*4+1]=half(k-back(hi));HT[i*4+2]=half((km[a]-km[r])*l.EX/((r-a)*l.SX/(W-1)));HT[i*4+3]=half((km[u]-km[b])*l.EX/((b-u)/W*l.SZ/(H-1)))}if(y%8==0)await rest()}
 l.tH=tex(HT,W,H,THREE.RGBAFormat,THREE.HalfFloatType);
 l.tM=await new Promise((ok,no)=>{const i=new Image;i.onload=()=>{const x=new THREE.Texture(i);x.flipY=false;x.generateMipmaps=false;x.minFilter=THREE.LinearFilter;x.needsUpdate=true;ok(x)};i.onerror=no;i.src=d.mask});
 l.way=packed(d.trail,l);await new Promise(r=>setTimeout(r));R.initTexture(l.tH);await new Promise(r=>setTimeout(r));R.initTexture(l.tM);return l}
const OPEN='Open this trek';
const lands={}; // id -> {lo, hi, load}
const script=src=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=()=>{e.remove();no(new Error('Could not load '+src))};document.head.append(e)});
const fetchLand=id=>{const s=lands[id];return s.load||=(async()=>{if(!window.TREK_DATA?.[id])await script(`data/${id}.js?v=2`);s.hi=await unpack(TREK_DATA[id],s.T,true);delete TREK_DATA[id];return s.hi})().catch(e=>{s.load=null;throw e})};

/* ---------- shared uniforms ---------- */
const U={uH:u(null),uSize:u(new THREE.Vector2(SX,SZ)),uBase:u(BASE),uEx:u(EX),uMask:u(null),uBand:u(new THREE.Vector2(1,0)),uTexel:u(new THREE.Vector2(.002,.002)),uIce:u(4.7),uSteep:u(1),uEdge:u(3.4),uIso:u(1),uPeak:u(9),uShow:u(0),uDash:u(230),uNoise:u(tNoise),uLight:u(null),uAo:u(null),
 uL:u(V(0,1,0)),uFar:u(40),uTime:u(0),uPx:u(PR),uAt:u(0),uDraw:u(0),uDir:u(1),uAmb:u(.4),uGlow:u(0),
 uShade:u(V()),uTone:u(V()),uLit:u(V()),uVale:u(V()),uAcc:u(V()),uWay:u(V(1,1,1)),
 uRes:u(new THREE.Vector2(1,1)),uSun:u(new THREE.Vector2),uMoon:u(new THREE.Vector2),uHor:u(.5),uSunUp:u(1),uMoonUp:u(-1),uNight:u(0),uDusk:u(0),uR:u(.05),uTop:u(V()),uMid:u(V()),uLow:u(V()),uMist:u(V()),uSunC:u(V())};
const mat=(v,f,x={},o={})=>new THREE.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms:{...U,...x},...o});
const qScene=new THREE.Scene(),qCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),qMesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2));qMesh.frustumCulled=false;qScene.add(qMesh);
const pass=(m,t)=>{qMesh.material=m;R.setRenderTarget(t);R.render(qScene,qCam);R.setRenderTarget(null)};
const flat={depthTest:false,depthWrite:false};
const rt=(w,h)=>new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
const rtL=rt(small?420:660,small?557:876),rtA=rt(440,584),mL=mat(SH.quad,SH.light,{},flat),mA=mat(SH.quad,SH.ao,{},flat);
U.uAo.value=rtA.texture;U.uLight.value=rtL.texture;

const S={uTurn:u(0),uPhase:u(0),uSunHold:u(0),uMoonHold:u(0),uShoot:u(V(0,0,0)),uShootD:u(new THREE.Vector2(1,0))};
const mSky=mat(SH.quad,SH.sky,S,flat);
S.uPhase.value=(((Date.now()-Date.UTC(2000,0,6,18,14))/864e5/29.530588)%1+1)%1; // real moon phase, 0 new, .5 full

/* ---------- terrain and mist ---------- */
// one sheet for every trek; the heights come from a texture, so any landscape can become any other
{const nx=small?320:500,nz=small?360:560,q=new Float32Array((nx+1)*(nz+1)*2),p=new Float32Array((nx+1)*(nz+1)*3),ix=new Uint32Array(nx*nz*6);
 let b=0,c=0;for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){q[b++]=i/nx;q[b++]=j/nz}
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*(nx+1)+i;ix[c++]=k;ix[c++]=k+nx+1;ix[c++]=k+1;ix[c++]=k+1;ix[c++]=k+nx+1;ix[c++]=k+nx+2}
 const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('uv',new THREE.BufferAttribute(q,2));g.setIndex(new THREE.BufferAttribute(ix,1));
 const m=new THREE.Mesh(g,mat(SH.terrV,SH.terrF));m.frustumCulled=false;scene.add(m);

 for(let l=0;l<4;l++){const c=new THREE.PlaneGeometry(190,190);c.rotateX(-Math.PI/2);c.translate(0,.35+l*.62,0);const m=new THREE.Mesh(c,mat(SH.mistV,SH.mistF,{uLayer:u(l)},{transparent:true,depthWrite:false,side:THREE.DoubleSide}));m.renderOrder=2+l;scene.add(m)}}

/* ---------- one landscape becoming another ---------- */
const MS=small?640:1024,hrt=()=>new THREE.WebGLRenderTarget(MS,MS,{depthBuffer:false,type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
const canMorph=!calm&&(R.extensions.has('EXT_color_buffer_float')||R.extensions.has('EXT_color_buffer_half_float'));
const rH=hrt(),rHf=hrt(),rM=rt(512,512),rMf=rt(512,512);
const X={uA:u(null),uB:u(null),uM:u(0),uS:u(new THREE.Vector4),uT:u(new THREE.Vector2)},mMH=mat(SH.quad,SH.morphH,X,flat),mMM=mat(SH.quad,SH.morphM,X,flat),mCp=mat(SH.quad,SH.copy,X,flat);
const morph={m:1,dur:1,from:null,n:0};let palette=null;
const KEYS=['top','mid','low','mist','shade','tone','lit','vale','acc'];
const paletteOf=t=>keys.map((k,i)=>i<5?k:k.map((v,j)=>j&&t.day?.[KEYS[j-1]]?hex(t.day[KEYS[j-1]][i-5]):v));
const blend=(A,B,m)=>m>=1?B:A.map((k,i)=>k.map((v,j)=>j?v.map((c,n)=>mix(c,B[i][j][n],m)):v));
const settle=()=>{U.uH.value=L.tH;U.uMask.value=L.tM;U.uSize.value.set(L.SX,L.SZ);U.uBase.value=L.BASE;U.uEx.value=L.EX;U.uBand.value.set(...L.band);U.uIce.value=L.ice;U.uSteep.value=L.steep;U.uEdge.value=L.edge;U.uIso.value=T.iso||1;U.uPeak.value=L.peak;U.uTexel.value.set(2.3/L.W,2.3/L.H);palette=paletteOf(L.T);pass(mA,rtA);last.set(9,9,9)};
function setLand(n,dur){if(L===n)return;const had=!!U.uH.value;
 if(had&&canMorph){X.uA.value=U.uH.value;pass(mCp,rHf);X.uA.value=U.uMask.value;pass(mCp,rMf)}
 morph.from={sx:U.uSize.value.x,sz:U.uSize.value.y,base:U.uBase.value,ex:U.uEx.value,band:U.uBand.value.toArray(),ice:U.uIce.value,steep:U.uSteep.value,edge:U.uEdge.value,peak:U.uPeak.value,tx:U.uTexel.value.toArray(),pal:palette||paletteOf(n.T)};
 L=n;T=n.T;SX=n.SX;SZ=n.SZ;BASE=n.BASE;EX=n.EX;
 if(!canMorph){morph.m=1;settle();return}
 if(!had){R.setRenderTarget(rHf);R.setClearColor(0,0);R.clear();R.setRenderTarget(rMf);R.clear();R.setRenderTarget(null);morph.from.base=0;morph.from.ex=n.EX;morph.from.sx=n.SX;morph.from.sz=n.SZ}
 morph.m=0;morph.dur=dur;U.uH.value=rH.texture;U.uMask.value=rM.texture;stepMorph(0)}
function stepMorph(dt){if(morph.m>=1)return;morph.m=Math.min(1,morph.m+dt/morph.dur);if(morph.m>=1){settle();return}
 const f=morph.from,m=morph.m,e=m*m*(3-2*m);U.uSize.value.set(mix(f.sx,SX,e),mix(f.sz,SZ,e));U.uBase.value=mix(f.base,BASE,e);U.uEx.value=mix(f.ex,EX,e);
 U.uBand.value.set(mix(f.band[0],L.band[0],e),mix(f.band[1],L.band[1],e));U.uIce.value=mix(f.ice,L.ice,e);U.uSteep.value=mix(f.steep,L.steep,e);U.uEdge.value=mix(f.edge,L.edge,e);U.uPeak.value=Math.max(f.peak,L.peak)+1;U.uTexel.value.set(mix(f.tx[0],2.3/L.W,e),mix(f.tx[1],2.3/L.H,e));palette=blend(f.pal,paletteOf(T),e);
 X.uM.value=e;X.uS.value.set(f.base,f.ex,BASE,EX);X.uT.value.set(U.uBase.value,U.uEx.value);
 X.uA.value=rHf.texture;X.uB.value=L.tH;pass(mMH,rH);X.uA.value=rMf.texture;X.uB.value=L.tM;pass(mMM,rM);
 if(morph.n++%(small?3:2)==0)pass(mA,rtA);last.set(9,9,9)}

/* ---------- what stands on a landscape: trail, lights, climbers ---------- */
let world=null,next=null; // next waits until the ground has settled
const trailAt=(t,o=V())=>{const f=clamp(t)*world.TN,i=Math.min(world.TN-1,f|0);return o.lerpVectors(world.trail[i],world.trail[i+1],f-i)};
const dots=(g0,pts,head,c)=>{const g=new THREE.BufferGeometry,p=new Float32Array(pts.length*3),r=new Float32Array(pts.length);pts.forEach((q,i)=>{p.set([q.x,q.y,q.z],i*3);r[i]=Math.random()});g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('rnd',new THREE.BufferAttribute(r,1));
 const m=new THREE.Points(g,mat(SH.dotV,SH.dotF,{uHead:u(head),uC:u(V(...c))},{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));m.frustumCulled=false;m.renderOrder=11;g0.add(m);return m};
function build(l){const t=l.T,G=new THREE.Group,sx=l.SX,sz=l.SZ,hy=(x,z)=>(kmIn(l,x/sx+.5,z/sz+.5)-l.BASE)*l.EX,geo=(la,lo)=>[((lo-l.D.bounds.w)/(l.D.bounds.e-l.D.bounds.w)-.5)*sx,((l.D.bounds.n-la)/(l.D.bounds.n-l.D.bounds.s)-.5)*sz];
 const way=l.way,trail=way.map((p,i)=>{let x=0,z=0,n=0;for(let k=-3;k<=3;k++){const q=way[i+k];if(q&&way[i-k]){x+=q[0];z+=q[1];n++}}return V(x/n,0,z/n)});{const y=trail.map(p=>hy(p.x,p.z));trail.forEach((p,i)=>{let s=0,n=0;for(let k=-3;k<=3;k++)if(y[i+k]!=null){s+=y[i+k];n++}p.y=mix(s/n,Math.max(s/n,y[i]),.6)+.045})}
 const TN=trail.length-1,P=[],A=[],B=[],Sd=[],Tt=[],I=[];trail.forEach((p,i)=>{const a=trail[Math.max(0,i-1)],b=trail[Math.min(TN,i+1)];for(const s of[-1,1]){P.push(p.x,p.y,p.z);A.push(a.x,a.y,a.z);B.push(b.x,b.y,b.z);Sd.push(s);Tt.push(i/TN)}});
 for(let i=TN-1;i>=0;i--){const k=i*2;I.push(k,k+1,k+2,k+2,k+1,k+3)} // last part first, so where a trail returns on itself the way out stays on top
 const g=new THREE.BufferGeometry;for(const[n,a,s]of[['position',P,3],['prev',A,3],['next',B,3],['side',Sd,1],['t',Tt,1]])g.setAttribute(n,new THREE.Float32BufferAttribute(a,s));g.setIndex(I);
 const add=(w,cs,gh,ord,fn)=>{const m=new THREE.Mesh(g,mat(SH.lineV,SH.lineF,{uW:u(w*PR),uCase:u(cs),uGhost:u(gh),uLift:u(gh?0:.0022)},{transparent:true,depthWrite:false,depthFunc:fn,side:THREE.DoubleSide}));m.frustumCulled=false;m.renderOrder=ord;G.add(m)};
 add(2,0,1,8,THREE.GreaterDepth);add(9,1,0,9,THREE.LessEqualDepth);add(2.9,0,0,10,THREE.LessEqualDepth);
 const w={l,G,trail,TN,km:l.D.km,PE:trail.map(p=>kmIn(l,p.x/sx+.5,p.z/sz+.5)),climb:null,stops:[],peaks:[]};
 if(l.full){dots(G,packed(l.D.homes,l).map(([x,z])=>V(x,hy(x,z)+.02,z)),0,[1,.62,.30]);
  const mk=Object.fromEntries(l.D.marks),at=f=>{const i=clamp(f)*TN,a=Math.min(TN-1,i|0);return V().lerpVectors(trail[a],trail[a+1],i-a)};
  const line=typeof t.climb[0]=='string'?Array.from({length:22},(_,i)=>at(mix(mk[t.climb[0]],mk[t.climb[1]],i/21))):t.climb.map(c=>{const[x,z]=geo(...c);return V(x,hy(x,z),z)});
  w.climb=new THREE.CatmullRomCurve3(line,false,'centripetal');w.climb.getLength();w.lamps=[];for(let g=0;g<8;g++)for(let i=0;i<7;i++)w.lamps.push((g/8+i*.0052+Math.random()*.004)%1);
  w.lampP=dots(G,w.lamps.map(()=>V()),1,[.80,.90,1]).geometry.attributes.position;
  w.stops=l.D.marks.filter(m=>t.stops[m[0]]).map(([id,f],i)=>{const[name,np,ele,txt]=t.stops[id];return{id,t:f,i,name,np,ele,txt,p:at(f),grow:0}});
  w.peaks=t.peaks.map(([name,np,ele,la,lo,txt],i)=>{const[x,z]=geo(la,lo);let y=0;for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++)y=Math.max(y,hy(x+a*.05,z+b*.05));return{peak:1,i,name,np,ele,txt,p:V(x,y+.06,z)}})}
 return w}
function place(w){if(world){scene.remove(world.G);world.G.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}world=w;scene.add(w.G);U.uDash.value=w.l.D.km*w.l.T.scale*3.8}

/* ---------- names on the map ---------- */
const lab=$('#labels'),mkL=(cls,name,sub)=>{const b=document.createElement('button');b.className=cls+' off';b.append(name);const s=document.createElement('small');s.textContent=sub;b.append(s);lab.append(b);return b};
const nf=n=>n.toLocaleString('en-US')+'\u00a0m';
let stops=[],peaks=[],spots=[];
function names(on){lab.replaceChildren();stops=peaks=spots=[];if(!on)return;stops=world.stops;peaks=world.peaks;spots=[...stops,...peaks];
 for(const s of stops){s.grow=0;s.dot=document.createElement('i');s.dot.title=s.name;lab.prepend(s.dot);s.el=mkL('stop',s.name,nf(s.ele))}
 for(const s of peaks)s.el=mkL('peak',s.name,nf(s.ele));
 for(const s of spots){s.w=0;s.el.onclick=()=>{if(mode=='pick'){enter(T.id,false,s.name);return}setWalk(false);open===s?hide():visit(s)};if(s.dot)s.dot.onclick=s.el.onclick}}

const me=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([0,0,0],3)),mat(SH.meV,SH.meF,{uMe:u(0)},{transparent:true,depthWrite:false}));me.frustumCulled=false;me.renderOrder=20;scene.add(me);

/* ---------- spring helpers ---------- */
class Sp{constructor(v,s){this.v=this.g=v;this.d=0;this.s=s}step(dt){const w=2/Math.max(.0001,this.s),x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x),c=this.v-this.g,t=(this.d+w*c)*dt;this.d=(this.d-w*t)*e;this.v=this.g+(c+t)*e;return this.v}set(v){this.v=this.g=v;this.d=0}}
const FLY=calm?.01:.85,HAND=calm?.01:.11;

/* ---------- camera ---------- */
let vw=1,vh=1;
const C={x:new Sp(0,FLY),y:new Sp(2,FLY),z:new Sp(0,FLY),az:new Sp(-.2,FLY),el:new Sp(.45,FLY),d:new Sp(90,FLY)};
const feel=s=>{for(const k in C)C[k].s=s};
let mode='pick';const pk=new Sp(1,.55),fi=new Sp(0,.4); // pk: 1 on the home page, 0 on a trek. fi: 1 while searching
const home=()=>{const a=vw/vh,v=T.view,o={...(a<1?v.tall:v.wide)};o.d=a<1?clamp(o.d/a,o.d*1.2,o.d*1.9):clamp(o.d/a,o.d*.587,o.d*.74);if(mode=='pick')o.d*=a<1?1.12:1.14;return o};
const go=(o,s=FLY)=>{feel(s);for(const k in o){if(k=='az'){let d=(o.az-C.az.g)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;C.az.g+=d}else C[k].g=o[k]}};
const bearing=t=>{const w=1.33/(world.km*T.scale)*1,a=trailAt(t-w),b=trailAt(t+w*1.36);return Math.atan2(-(b.x-a.x),-(b.z-a.z))}; // camera sits behind the walker
// find the lowest, straightest view of a point that no ridge blocks
const blocked=(p,az,el,d)=>{const ex=Math.sin(az)*Math.cos(el),ey=Math.sin(el),ez=Math.cos(az)*Math.cos(el);for(let s=.5;s<d+.6;s+=.3){const x=p.x+ex*s,z=p.z+ez*s;if(Math.abs(x)>SX/2||Math.abs(z)>SZ/2)return false;if(yAt(x,z)>p.y+.12+ey*s-s*.025)return true}return false};
// and prefer an open foreground: ground close under the lens fills the picture with nothing
const crowd=(p,az,el,d)=>{const sx=Math.sin(az),sz=Math.cos(az),c=Math.cos(el),h=Math.sin(el);let n=0;for(const f of[.5,.75,.95])for(const w of[-.26,0,.26]){const s=d*f,x=p.x+sx*c*s+sz*w*(d-s+3),z=p.z+sz*c*s-sx*w*(d-s+3);if(Math.abs(x)<SX/2&&Math.abs(z)<SZ/2)n+=sstep(2.1,.5,p.y+h*s-yAt(x,z))}return n*.09};
const clear=(p,az,d,near=0)=>{let best=null,m=1e9;for(const o of[0,.25,-.25,.5,-.5,.8,-.8,1.1,-1.1])for(const e of[.15,.19,.24,.30,.38,.47,.57,.68,.80]){const k=e*1.5+Math.abs(o)*.42+(near?Math.abs(o-near.o)*.25+Math.abs(e-near.el)*.3:0);if(k<m&&!blocked(p,az+o,e,d)){const q=k+crowd(p,az+o,e,d);if(q<m){m=q;best={o,az:az+o,el:e}}}}return best||{o:0,az,el:.8}};
const lookStop=s=>{const v=s.peak?null:clear(s.p,soft(s.t),11.5);go({x:s.p.x,y:s.p.y+(s.peak?-.9:.2),z:s.p.z,d:s.peak?17:11.5,el:v?v.el:.20,az:v?v.az:T.face+clamp(wrap(C.az.g-T.face),-.6,.6)})};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const soft=t=>{const F=T.face,b=bearing(t)-F;return F+Math.atan2(Math.sin(b),Math.cos(b)+.9)}; // lean toward the high peaks so they stay in view
const eye=V(),aim=V(),rise=new Sp(.2,.3); // rise: how far a phone lifts the point to clear the popup
function placeCam(dt){for(const k in C)C[k].step(dt);const e=C.el.v,d=C.d.v,a=C.az.v;aim.set(C.x.v,C.y.v,C.z.v);
 eye.set(aim.x+Math.sin(a)*Math.cos(e)*d,aim.y+Math.sin(e)*d,aim.z+Math.cos(a)*Math.cos(e)*d);
 if(Math.abs(eye.x)<SX/2&&Math.abs(eye.z)<SZ/2)eye.y=Math.max(eye.y,yAt(eye.x,eye.z)+.7);
 const near=sstep(45,14,d),p=pk.step(dt),q=fi.step(dt);cam.setViewOffset(vw,vh,vw>=900?-vw*mix(.065+.095*q,.10*p,near):vw>=760?-vw*mix(.17*q,.05*p,near):0,vh*(vw<760?mix(.02+.10*p,mix(.02+rise.step(dt)*un.v,.09,p),near):mix(.075-.045*q,mix(-.055,.07,p),near)),vw,vh);cam.position.copy(eye);cam.lookAt(aim);cam.updateMatrixWorld()}

/* ---------- time of day. a: 0 sunrise (right), quarter turn noon, half turn sunset (left) ---------- */
const side=new Sp(0,.16),sky={a:new Sp(calm?.8:-.62,.16),held:null,hold:[new Sp(0,.18),new Sp(0,.18)],fling:0};
const arc={cx:0,cy:0,rx:1,ry:1};
const hex=h=>{const n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255].map(v=>v/255)};
// e, sky top, sky middle, horizon, ground mist, shade, tone, light, valley, accent
const keys=[
 [-1,  '#0a1030','#1b2857','#41558f','#16204a','#0c1436','#34497e','#c3d3f6','#1b3f63','#ffd79a'],
 [-.32,'#0c1236','#212c61','#4c5c99','#1a234f','#0e163b','#3a4c84','#bccbf2','#1e4068','#ffd79a'],
 [-.13,'#1c1f55','#5c4585','#cc7a95','#33285c','#1f1c4c','#614c8c','#e8aec0','#3f4079','#ffd9a6'],
 [0,   '#2f3678','#a45c93','#ff8a72','#4f3670','#2f2763','#925a93','#ffb099','#524780','#ffe9bd'],
 [.17, '#40609f','#c884a8','#ffab84','#68477a','#3a3778','#ac6c95','#ffcfa8','#645f8c','#fff0c9'],
 [.40, '#3f8dab','#a2cccb','#f7ecd0','#e9efe2','#2b5871','#86aaa3','#fffaf0','#86ab7c','#e8482b'],
 [1,   '#2f86a8','#8fc6cd','#eaf1e0','#e6f0e8','#245a72','#7caaa6','#ffffff','#79a878','#e8482b']].map(k=>k.map((v,i)=>i?hex(v):v));
const pick=(e,j)=>{let i=0;while(i<palette.length-2&&e>palette[i+1][0])i++;const A=palette[i],B=palette[i+1],t=clamp((e-A[0])/(B[0]-A[0]));return A[j].map((v,k)=>mix(v,B[j][k],t))};
let OR=60;const ray=V(),under=b=>{ray.set(b.x/vw*2-1,1-b.y/vh*2,.5).unproject(cam).sub(eye).normalize();for(let t=2;t<75;t+=1+t*.03){const x=eye.x+ray.x*t,y=eye.y+ray.y*t,z=eye.z+ray.z*t;if(Math.abs(x)<SX/2-1.5&&Math.abs(z)<SZ/2-1.5&&y<yAt(x,z))return true}return false}; // is the body behind a ridge?
const last=V(9,9,9),tmp=V(),rgt=V(),fwd=V();
function placeSky(dt){
 {const p=vw<760?0:clamp(fi.v),l=mix(arc.l,Math.min(vw*.46,660),p),r=vw-arc.l;arc.cx=(l+r)/2;arc.rx=(r-l)/2;const k=arc.cx.toFixed(1)+' '+arc.ry.toFixed(1)+' '+arc.cy.toFixed(1);if(k!==arc.k){arc.k=k;$('#arc path').setAttribute('d',`M${l} ${arc.cy}A${arc.rx} ${arc.ry} 0 0 1 ${r} ${arc.cy}`)}} // while searching, the sky path keeps clear of the results
 if(sky.held==null&&Math.abs(sky.fling)>.002&&!calm){sky.a.g+=sky.fling*dt;sky.fling*=Math.exp(-dt*2.6)}
 const a=sky.a.step(dt),e=Math.sin(a),sun={x:arc.cx+arc.rx*Math.cos(a),y:arc.cy-arc.ry*e},moon={x:arc.cx-arc.rx*Math.cos(a),y:arc.cy+arc.ry*e};
 const night=sstep(.02,-.24,e);U.uNight.value=night;
 U.uSun.value.set(sun.x/vh,1-sun.y/vh);U.uMoon.value.set(moon.x/vh,1-moon.y/vh);U.uSunUp.value=e;U.uMoonUp.value=-e;S.uTurn.value=a;
 [U.uTop,U.uMid,U.uLow,U.uMist,U.uShade,U.uTone,U.uLit,U.uVale,U.uAcc].forEach((o,i)=>o.value.set(...pick(e,i+1)));
 const g=sstep(.02,.42,e);U.uSunC.value.set(1,mix(.70,.95,g),mix(.44,.80,g));U.uDusk.value=sstep(-.24,.0,e)*sstep(.46,.10,e);
 // light follows the body you hold, as seen from where you stand
 const day=e>0,q=day?1:-1,s=Math.abs(e);fwd.set(-Math.sin(C.az.v),0,-Math.cos(C.az.v));rgt.set(-fwd.z,0,fwd.x);
 tmp.set(0,0,0).addScaledVector(rgt,Math.cos(a)*q).addScaledVector(fwd,-.30-.12*s);tmp.y=.10+.76*s;tmp.normalize();U.uL.value.copy(tmp);
 U.uDir.value=day?sstep(0,.18,e)*1.14:sstep(0,.26,s)*.84;U.uAmb.value=mix(mix(.44,.46,g),.42,night);U.uGlow.value=sstep(-.22,-.01,e)*sstep(.24,.03,e)*.55;
 // interface takes its colours from the same air
 const m=U.uMist.value,css=v=>[v.x,v.y,v.z].map(c=>Math.round(c*255)).join(' '),ms=css(m),light=m.x*.3+m.y*.59+m.z*.11>.56;
 if(ms!==sky.ms){sky.ms=ms;const st=stage.style;st.setProperty('--mist',ms);st.setProperty('--ink',light?'#14343f':'#ffffff');st.setProperty('--halo',light?'240 246 238':css(U.uShade.value));st.setProperty('--deep',css(U.uShade.value));st.setProperty('--acc',`rgb(${css(U.uAcc.value)})`)}
 if(last.distanceToSquared(tmp)>2e-6){last.copy(tmp);pass(mL,rtL)}
 sky.hold[0].g=sky.held==0?1:0;sky.hold[1].g=sky.held==1?1:0;S.uSunHold.value=sky.hold[0].step(dt);S.uMoonHold.value=sky.hold[1].step(dt);
 const put=(el,b,up)=>{el.style.transform=`translate(${b.x}px,${b.y}px)`;const o=sky.held!=null&&el.classList.contains('held')?Math.max(.15,sstep(-.12,.02,up)):sstep(-.05,.04,up);el.style.opacity=o;el.style.pointerEvents=o>.3||el.classList.contains('held')?'auto':'none'};
 put($sun,sun,e);put($moon,moon,-e);
 const mins=Math.round(((a/TAU*1440+360)%1440+1440)%1440)%1440,hh=mins/60|0,mm=mins%60,tx=`${hh%12||12}:${String(mm).padStart(2,'0')} ${hh<12?'am':'pm'}`;
 $sun.classList.toggle('ghost',day&&under(sun));$moon.classList.toggle('ghost',!day&&under(moon));
 const say=mins<300||mins>=1170?'Night':mins<350?'First light':mins<400?'Sunrise':mins<690?'Morning':mins<750?'Noon':mins<1005?'Afternoon':mins<1085?'Sunset':'Dusk';
 if(tx!==sky.tx){sky.tx=tx;clockB.textContent=tx;clockS.textContent=sky.touched?say:(day?'Hold the sun and move it':'Hold the moon and move it');for(const o of[$sun,$moon]){o.setAttribute('aria-valuenow',mins);o.setAttribute('aria-valuetext',tx+', '+say)}}
 const b=day?sun:moon,off=b.x-arc.cx;if(vw<760)side.g=Math.abs(off)<arc.rx*.2?0:off>0?-1:1;else side.g=0;const w=side.step(dt),aw=Math.abs(w),qx=clamp(b.x+w*(OR+82),92,vw-92),qy=mix(Math.min(b.y,arc.cy-30)+OR,Math.min(b.y,arc.cy-10)-27,aw);clock.style.transform=`translate(${qx}px,${qy}px)`;sky.cb=[qx-88,qy,176,50];sky.turn=1-sstep(0,.12,Math.min(aw,Math.abs(1-aw))); // on a phone the clock sits beside the body, not over the map
 {const q=sky.cb;sky.cx=!card.hidden&&cardX!=null&&q[0]<cardX+cw+6&&q[0]+q[2]>cardX-6&&q[1]<cardY+ch&&q[1]+q[3]>cardY-6}sky.co=intro<1||sky.cx?0:sky.held!=null||!sky.touched||sky.near>0?1:0;clock.style.opacity=sky.co*sky.turn;
 if(sky.near>0&&sky.held==null)sky.near-=dt;return e}
const $sun=$('#sun'),$moon=$('#moon'),clock=$('#clock'),clockB=document.createElement('b'),clockS=document.createElement('span');clock.append(clockB,clockS);
[$sun,$moon].forEach((el,k)=>{let off=0,pt=0,pa=0;
 const ang=ev=>{const r=stage.getBoundingClientRect(),x=(ev.clientX-r.left-arc.cx)/arc.rx,y=(arc.cy-(ev.clientY-r.top))/arc.ry;return Math.hypot(x,y)<.22?null:Math.atan2(y,x)};
 el.addEventListener('pointerdown',ev=>{el.setPointerCapture(ev.pointerId);el.classList.add('held');$('#arc').classList.add('held');sky.held=k;sky.touched=true;sky.tx='';sky.fling=0;sky.a.s=calm?.01:.13;const g=ang(ev);off=g==null?0:sky.a.g-g;pt=performance.now();pa=sky.a.g;endIntro()});
 el.addEventListener('pointermove',ev=>{if(sky.held!==k)return;const g=ang(ev);if(g==null)return;let d=(g+off-sky.a.g)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;sky.a.g+=d;const n=performance.now(),q=(n-pt)/1000;if(q>.02){sky.fling=mix(sky.fling,clamp((sky.a.g-pa)/q,-1.3,1.3),.5);pt=n;pa=sky.a.g}});
 const up=()=>{if(sky.held!==k)return;sky.held=null;el.classList.remove('held');$('#arc').classList.remove('held');sky.near=1.8;if(performance.now()-pt>90)sky.fling=0};
 el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);
 el.addEventListener('keydown',ev=>{const s={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:4,PageDown:-4}[ev.key];if(!s)return;ev.preventDefault();sky.touched=true;sky.near=1.8;sky.a.s=.3;sky.a.g+=s*TAU/96;endIntro();const e=Math.sin(sky.a.g);if(e<0&&el===$sun)$moon.focus();if(e>=0&&el===$moon)$sun.focus()})});

/* ---------- walking ---------- */
const at=new Sp(0,.5);let walking=false,pause=0,open=null,follow=false,intro=calm?1:0,t0=null;
const whereEl=$('#where'),walkB=$('#walk'),walkT=$('#walk span');
const setWalk=v=>{walking=v;nameWalk()},nameWalk=()=>{const x=walking?'Pause':at.g>.999?'Walk it again':at.g>.004?'Keep walking':'Walk the trail';if(walkT.textContent!==x){walkT.textContent=x;walkB.classList.toggle('going',walking)}};
function endIntro(){if(intro<1){intro=1;if(world)draw=1;if(sky.held==null)sky.a.s=calm?.01:.16}}
function visit(s,fly=true){endIntro();if(!s.peak){at.s=calm?.01:.95;at.g=s.t;follow=false;setWalk(false)}if(fly)lookStop(s);show(s)}
walkB.onclick=()=>{endIntro();if(walking){setWalk(false);return}if(at.g>.999)at.set(0);hide();follow=true;pause=0;setWalk(true)};
$('#whole').onclick=()=>{endIntro();follow=false;setWalk(false);hide();go(home(),calm?.01:1.1)};

/* ---------- popup ---------- */
const card=$('#card'),lead=$('#lead path'),un=new Sp(0,.4);let cw=0,ch=0,cardX=null,cardY=null;
function show(s){if(open===s&&un.g==1)return;open=s;for(const o of stops)o.dot.classList.toggle('on',o===s);
 card.hidden=false;{const n=card.querySelector('.np'),dv=T.lang!='en';n.textContent=s.np;n.lang=T.lang;n.classList.toggle('deva',dv)}card.querySelector('h2').textContent=s.name;
 card.querySelector('.meta').textContent=nf(s.ele)+(s.peak?'':s.t?`, ${(s.t*world.km).toFixed(1)} km along the trail`:', start of the trail');card.querySelector('.txt').textContent=s.txt;
 const n=s.peak?null:stops[s.i+1],b=$('#next');b.hidden=!n;if(n){b.textContent='Next: '+n.name;b.onclick=()=>{setWalk(false);visit(n)}}
 cw=card.offsetWidth;ch=card.offsetHeight;cardX=null;rise.g=clamp(.48-(vh-UB-ch-34)/vh,.12,.36);un.v=0;un.d=0;un.g=1;un.s=calm?.01:.42;card.classList.add('furl');void card.offsetWidth;card.classList.remove('furl')}
function hide(){if(!open)return;open=null;for(const o of stops)o.dot.classList.remove('on');un.g=0;un.s=calm?.01:.16;card.classList.add('furl')}
$('#close').onclick=hide;addEventListener('keydown',e=>{if(e.key=='Escape')hide()});
let lastOpen=null;
function placeCard(dt){if(open)lastOpen=open;const k=un.step(dt);if(card.hidden)return;if(!open&&k<.02){card.hidden=true;lead.setAttribute('d','');return}
 const s=lastOpen,narrow=vw<760,floor=vh-UB;let x,y,left=false;
 if(narrow){x=(vw-cw)/2;y=floor-ch+4}else{const g=Math.max(96,s.w/2+34);left=!!s.peak;x=left?s.sx-cw-g:s.sx+g;if(x<20){x=s.sx+g;left=false}if(x+cw>vw-20){x=s.sx-cw-g;left=true}x=clamp(x,20,vw-cw-20);y=clamp(s.sy-ch*.5,24,Math.max(24,floor-ch+20))}
 const f=cardX==null?1:1-Math.exp(-dt*9);cardX=mix(cardX??x,x,f);cardY=mix(cardY??y,y,f);
 const o=clamp((k-.25)/.75),c=(1-o)*100;card.style.transform=`translate(${cardX}px,${cardY+(narrow?(1-o)*24:0)}px)`;card.style.clipPath=narrow?`inset(${c}% 0 0 0)`:left?`inset(0 0 0 ${c}%)`:`inset(0 ${c}% 0 0)`;card.style.opacity=sstep(0,.3,o);
 if(narrow)lead.setAttribute('d','');else{const X=left?cardX+cw:cardX,Y=clamp(s.sy,cardY+20,cardY+ch-20),p=clamp(k/.4),d=left?-9:9;lead.setAttribute('d',`M${s.sx+d} ${s.sy}L${mix(s.sx+d,X,p)} ${mix(s.sy,Y,p)}`)}}

/* ---------- elevation profile ---------- */
const prof=$('#prof'),psvg=prof.querySelector('svg'),pf={};
function drawProf(){if(mode!='trek'||!world)return;const PE=world.PE,TN=world.TN,a0=Math.min(...PE),a1=Math.max(...PE),w=prof.clientWidth,h=prof.clientHeight,names=w>560,top=10,bot=names?h-24:h-2,lo=a0-(a1-a0)*.07,hi=a1+(a1-a0)*.02,X=t=>t*w,Y=e=>bot-(e-lo)/(hi-lo)*(bot-top);Object.assign(pf,{w,h,X,Y});
 let d='';for(let x=0;x<=w;x+=2){const f=x/w*TN,i=Math.min(TN,Math.round(f));d+=(x?'L':'M')+x+' '+Y(PE[i]).toFixed(1)}const area=d+`L${w} ${bot}L0 ${bot}Z`;
 const used=[],txt={};if(names)for(const s of stops.slice().sort((a,b)=>rank(b)-rank(a))){const x=X(s.t),L=s.name.length*7.4,a=s.t<.03?0:s.t>.97?1:.5,x0=x-L*a;if(!used.some(q=>x0<q[1]+10&&x0+L+10>q[0])){used.push([x0,x0+L]);txt[s.i]=a}}
 const nm=stops.map((s,i)=>{const x=X(s.t),y=Y(PE[Math.round(s.t*TN)]);return`<circle cx="${x}" cy="${y}" r="3.2" fill="var(--ink)"/>`+(i in txt?`<text data-i="${i}" x="${x}" y="${h-3}" text-anchor="${txt[i]==0?'start':txt[i]==1?'end':'middle'}">${s.name}</text>`:'')}).join('');
 psvg.innerHTML=`<defs><clipPath id="pc"><rect id="pr" x="0" y="-20" height="${h+20}" width="0"/></clipPath><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ink)" stop-opacity=".26"/><stop offset="1" stop-color="var(--ink)" stop-opacity="0"/></linearGradient><linearGradient id="pa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acc)" stop-opacity=".55"/><stop offset="1" stop-color="var(--acc)" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#pg)"/><path d="${d}" fill="none" stroke="var(--ink)" stroke-opacity=".6" stroke-width="1.2"/><g clip-path="url(#pc)"><path d="${area}" fill="url(#pa)"/><path d="${d}" fill="none" stroke="var(--acc)" stroke-width="2.6" stroke-linejoin="round"/></g>${nm}<circle id="pd" r="7" fill="var(--acc)" stroke="var(--ink)" stroke-width="2"/>`;pf.r=$('#pr');pf.d=$('#pd');pf.t=[...psvg.querySelectorAll('text')]}
let scrub=false;const scrubTo=ev=>{const r=prof.getBoundingClientRect();at.s=calm?.01:.22;at.g=clamp((ev.clientX-r.left)/pf.w);};
prof.addEventListener('pointerdown',ev=>{endIntro();prof.setPointerCapture(ev.pointerId);scrub=follow=true;setWalk(false);hide();scrubTo(ev)});
prof.addEventListener('pointermove',ev=>scrub&&scrubTo(ev));
const drop=()=>{if(!scrub)return;scrub=false;const n=stops.reduce((a,b)=>Math.abs(b.t-at.g)<Math.abs(a.t-at.g)?b:a);if(Math.abs(n.t-at.g)*pf.w<9)visit(n);setWalk(false)};
prof.addEventListener('pointerup',drop);prof.addEventListener('pointercancel',()=>scrub=false);
prof.addEventListener('keydown',ev=>{const s={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[ev.key];if(!s)return;ev.preventDefault();const n=s>0?stops.find(o=>o.t>at.g+.002):stops.findLast(o=>o.t<at.g-.002);if(n){setWalk(false);visit(n)}});

/* ---------- turning and zooming the map ---------- */
const pts=new Map;let pin=null;
cv.addEventListener('pointerdown',e=>{endIntro();tour.hold=5;endFind();cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);pin=null;cv.classList.add('held');cv._m=0;feel(HAND);for(const k in C)C[k].g=C[k].v;if(walking)setWalk(false);follow=false});
cv.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;cv._m+=Math.abs(dx)+Math.abs(dy);
 if(pts.size==1&&!(e.buttons&2)&&!e.shiftKey){C.az.g-=dx*.0052;C.el.g=clamp(C.el.g+dy*.0036,.12,.95)}
 else if(pts.size==1)pan(dx,dy);
 else{const[a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pin)zoom(pin/d);pin=d;pan(dx/2,dy/2)}});
const pan=(dx,dy)=>{const s=C.d.g*.00085,a=C.az.g,X=-dx*s,Z=-dy*s*1.5;C.x.g=clamp(C.x.g+X*Math.cos(a)+Z*Math.sin(a),-SX/2,SX/2);C.z.g=clamp(C.z.g-X*Math.sin(a)+Z*Math.cos(a),-SZ/2,SZ/2);C.y.g=yAt(C.x.g,C.z.g)*.6+1};
const zoom=f=>{C.d.g=clamp(C.d.g*f,5.5,105)};
const lift=e=>{pts.delete(e.pointerId);pin=null;if(!pts.size)cv.classList.remove('held');if(cv._m<4&&e.type=='pointerup')hide()};cv.addEventListener('pointerup',lift);cv.addEventListener('pointercancel',lift);cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{e.preventDefault();endIntro();tour.hold=5;feel(.2);zoom(Math.exp(clamp(e.deltaY,-80,80)*.0022))},{passive:false});

/* ---------- labels ---------- */
const pv=V();let labT=0;
const hidden=p=>{const dx=eye.x-p.x,dy=eye.y-p.y,dz=eye.z-p.z,L=Math.hypot(dx,dy,dz);for(let s=.5;s<Math.min(L,26);s+=.35+s*.03){const k=s/L,x=p.x+dx*k,z=p.z+dz*k;if(Math.abs(x)>SX/2||Math.abs(z)>SZ/2)break;if(yAt(x,z)>p.y+.18+dy*k)return true}return false};
function placeLabels(dt){const UB=mode=='pick'?0:footH;labT-=dt;const re=labT<=0;if(re)labT=.12;
 for(const s of spots){pv.copy(s.p).project(cam);s.sx=(pv.x*.5+.5)*vw;s.sy=(.5-pv.y*.5)*vh;s.in=pv.z<1&&s.sx>-20&&s.sx<vw+20&&s.sy>0&&s.sy<vh+30;
  if(!s.peak){const seen=U.uDraw.value>=s.t-.0005&&vis.v>.9;s.grow=mix(s.grow,seen?1:0,1-Math.exp(-dt*(calm?99:4)));s.dot.style.transform=`translate(${s.sx.toFixed(1)}px,${s.sy.toFixed(1)}px) scale(${(s.grow*(1+Math.sin(s.grow*Math.PI)*.4)).toFixed(3)})`;s.dot.style.visibility=s.in&&s.sy<vh-UB*.55&&!(mode=='pick'&&s.sx<panel[0]+panel[2]+10&&s.sy>panel[1]-10)?'visible':'hidden'}
  if(!s.w){s.w=s.el.offsetWidth;s.eh=s.el.offsetHeight}
  s.lx=clamp(s.sx-s.w/2,4,Math.max(4,vw-s.w-4));s.ly=s.sy-s.eh-(s.peak?0:3);s.el.style.transform=`translate(${s.lx.toFixed(1)}px,${s.ly.toFixed(1)}px)`}
 if(!re)return;const ord=spots.slice().sort((a,b)=>(b===open)-(a===open)||rank(b)-rank(a)),box=[];if(!card.hidden&&vw>760&&cardX!=null)box.push([cardX,cardY,cw,ch]);if(sky.co)box.push(sky.cb);if(mode=='pick')box.push(panel,brand);
 const bd=Math.sin(sky.a.v)>0?U.uSun.value:U.uMoon.value;
 for(const s of ord){let ok=s.in&&s.ly>2&&s.sy<vh-UB+12&&intro>=1&&(s.peak||s.grow>.6);if(ok&&!(s===open)){ok=!hidden(s.p)||(!s.peak&&C.d.v>36)}
  if(ok){const b=[s.lx,s.ly,s.w,s.eh];ok=s===open||!box.some(q=>b[0]<q[0]+q[2]+3&&b[0]+b[2]+3>q[0]&&b[1]<q[1]+q[3]+1&&b[1]+b[3]+1>q[1]);if(ok)box.push(b)}s.el.classList.toggle('off',!ok);if(s.dot)s.dot.style.opacity=C.d.v>36||s===open||!hidden(s.p)?1:.3;s.el.tabIndex=ok?0:-1}}
function rank(s){if(s.peak)return s.i==0?20:6-s.i*.5;const k=T.key.indexOf(s.id);return k<0?7:19-k}

/* ---------- layout ---------- */
let UB=200,footH=200,panel=[0,0,0,0],brand=[0,0,0,0];const measure=()=>{footH=UB=$('footer').offsetHeight-50;const p=$('#pick');panel=[p.offsetLeft,p.offsetTop,p.offsetWidth,p.offsetHeight];const b=$('#brand');brand=[b.offsetLeft,b.offsetTop,b.offsetWidth,b.offsetHeight]};function fit(){vw=stage.clientWidth;vh=stage.clientHeight;measure();R.setSize(vw,vh,false);cam.aspect=vw/vh;cam.fov=vw/vh<1?42:34;U.uRes.value.set(vw*PR,vh*PR);
 arc.l=vw/2-Math.min(vw*.5-(vw<760?44:90),vh*1.05);arc.cy=vh*(vw<760?.34:.36);arc.ry=arc.cy-(vw<760?64:78);U.uHor.value=1-arc.cy/vh-.03;U.uR.value=clamp((vw<760?34:46)/vh,.035,.075);OR=U.uR.value*vh+14;drawProf();for(const s of spots)s.w=0;if(T&&!follow&&!open&&C.d.g>40){const o=home();for(const k in o)if(k!='az')C[k].g=o[k]}cw=card.offsetWidth;ch=card.offsetHeight}
new ResizeObserver(fit).observe(stage);new ResizeObserver(measure).observe($('footer')); // its lines wrap and fill in later
document.fonts?.ready.then(()=>{for(const s of spots)s.w=0;drawProf()});
/* ---------- moving between landscapes ---------- */
const vis=new Sp(0,.22);let draw=0,chosen=null,dwell=0,opening=null;
const pickEl=$('#pick'),footer=$('footer'),say=$('#say'),nowB=$('#now'),holdB=$('#hold'),tick=()=>new Promise(r=>requestAnimationFrame(r));
for(const t of TREKS)lands[t.id]={T:t};
const loOf=id=>{const s=lands[id];return s.loading||=unpack(TREK_PREVIEWS[id],s.T,false).then(l=>s.lo=l)};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function choose(id){if(chosen===id)return;const s=lands[id],first=!chosen;chosen=id;nowB.textContent=s.T.name;nowB.setAttribute('aria-label','Open '+s.T.name);
 const run=()=>{if(chosen!==id)return;const l=s.hi||s.lo;tour.on=false;tour.s=0;lab.classList.add('gone');setLand(l,first?2.8:mode=='pick'&&!finding?2.6:1.5);next=build(l);
  if(first){const o=home();for(const k in o)C[k].set(o[k]);if(!calm){C.d.v=o.d*.7;C.el.v=.2;C.az.v=o.az-.7;feel(1.7);for(const k in o)C[k].g=o[k]}}else go(home(),calm?.01:finding?1.1:1.9);
  clearTimeout(dwell);dwell=setTimeout(()=>sharpen(id).catch(()=>{}),first?300:450)};
 s.hi||s.lo?run():loOf(id).then(run)}
async function sharpen(id){const l=await fetchLand(id);while(chosen===id&&(morph.m<1||!L))await tick();if(chosen===id&&L!==l){setLand(l,.8);next=build(l)}return l}
// keep only a few full landscapes in memory
const used=[];function tidy(){const i=used.indexOf(chosen);if(i>=0)used.splice(i,1);used.push(chosen);for(const id in lands){const s=lands[id],l=s.hi;if(!l||used.slice(-3).includes(id)||id===tour.next||L===l||world?.l===l||next?.l===l)continue;s.hi=s.load=null;l.tH.dispose();l.tM.dispose()}}
const morning=()=>{if(sky.touched||sky.held!=null)return;sky.a.s=calm?.01:.9;sky.a.g=sky.a.v+wrap(.62-sky.a.v)};
async function enter(id,quiet,spot){if(mode=='trek')return;opening=id;choose(id);const T0=lands[id].T;say.textContent='Opening '+T0.name+'…';
 try{await sharpen(id)}catch(e){if(opening===id){opening=null;say.textContent=T0.name+' could not load. Check your connection and try again.'}return}
 while(chosen===id&&opening===id&&(next||!world?.l.full||world.l.id!==id))await tick();if(chosen!==id||opening!==id||mode=='trek')return;
 opening=null;say.textContent='';endFind(true);endIntro();morning();tour.on=false;draw=1;mode='trek';stage.dataset.mode='trek';pickEl.inert=true;footer.inert=false;pk.g=0;at.set(0);follow=false;pause=0;walkB._s=null;tidy();
 footer.querySelector('h1').textContent=T.name;footer.querySelector('.src').innerHTML=`Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Elevation: ${T.dem=='cop'?'<a href="https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model">Copernicus DEM</a> © DLR, Airbus':'<a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a>'}. Heights stretched ${T.ex}×.`;
 document.title=T.name+' | Pagdandi';lab.classList.remove('gone');names(true);fit();const s=spot&&spots.find(o=>o.name===spot);if(s)visit(s);else go(home(),calm?.01:1.2);if(!quiet)trail2url(id)}
function leave(quiet){if(mode!='trek')return;hide();setWalk(false);follow=false;names(false);mode='pick';stage.dataset.mode='pick';pickEl.inert=false;footer.inert=true;pk.g=1;at.set(0);tour.on=false;tour.s=0;go(home(),calm?.01:1.2);document.title='Pagdandi: great treks in 3D';nowB.focus({preventScroll:true});if(!quiet)trail2url('')}
$('#back').onclick=()=>leave();
const trail2url=id=>{try{history.pushState(null,'',id?'#'+id:location.pathname+location.search)}catch(e){}};
addEventListener('popstate',()=>{const id=location.hash.slice(1);if(lands[id]){if(mode=='trek'&&chosen!==id)leave(true);enter(id,true)}else leave(true)});

/* ---------- home page: drifting along one trail after another while a day goes by ---------- */
const tour={on:false,was:0,t:0,b:1,s:0,hold:0,fade:0,still:calm,see:0,seeT:0,next:null,order:shuffle(TREKS.map(t=>t.id)),end:false};
const DAY=170,PACE=.42; // seconds for a whole day; world units a second
const after=id=>{const o=tour.order;return o[(o.indexOf(id)+1)%o.length]};
function drift(dt){
 const off=mode!='pick'||finding||opening||tour.still||calm;holdB.classList.toggle('off',tour.still);
 if(off){if(tour.on){tour.on=false;lab.classList.add('gone')}tour.s=0;return}
 if(!sky.touched&&intro>=1&&sky.held==null)sky.a.g+=dt*TAU/DAY;
 if(pts.size){tour.hold=5;return}if(tour.hold>0){tour.hold-=dt;return}
 if(next||!world||world.l.id!==chosen||!world.l.full||morph.m<1){tour.s=0;return}
 tour.s+=dt;
 if(!tour.on){if(tour.s<(tour.end?1.2:2.2)||intro<1)return; // look at the whole landscape first
  if(tour.end){tour.end=false;const n=tour.next;tour.next=null;tour.s=0;if(n&&lands[n].hi){choose(n);tidy();return}}
  const len=world.km*T.scale,top=world.stops.find(s=>s.id===T.key[0])||world.stops.at(-1);tour.b=Math.min(1,top.t+3/len);tour.t=Math.max(0,tour.b-17/len);tour.b=Math.min(1,Math.max(tour.b,tour.t+12/len));
  tour.on=true;tour.s=0;tour.see=0;tour.seeT=0;tour.fade=0;names(true);lab.classList.remove('gone')}
 tour.t+=dt*PACE*sstep(0,4,tour.s)/(world.km*T.scale);tour.fade=Math.min(1,tour.fade+dt*.5);
 if(tour.s>3&&!tour.next&&!navigator.connection?.saveData){const n=tour.next=after(chosen);fetchLand(n).catch(()=>{})}
 if((tour.seeT-=dt)<0){tour.seeT=.7;const p=trailAt(Math.min(1,tour.t+1.5/(world.km*T.scale)));tour.see=clear(p,soft(tour.t),14,tour.see);tour.p=p}
 const p=trailAt(tour.t,ray);go({x:p.x,y:p.y+.5,z:p.z,d:14,az:tour.see.az,el:Math.max(.2,tour.see.el)},2.6);
 if(tour.t>=tour.b){tour.on=false;tour.end=true;tour.s=0;lab.classList.add('gone');go(home(),2)}}
holdB.onclick=()=>{endIntro();tour.still=!tour.still;holdB.setAttribute('aria-label',tour.still?'Start the drift':'Pause the drift');if(tour.still)for(const k in C)C[k].g=C[k].v};if(calm)holdB.hidden=true;
nowB.onclick=()=>enter(chosen);
$('#any').onclick=()=>{const o=TREKS.filter(t=>t.id!==chosen);enter(o[Math.random()*o.length|0].id)};

/* ---------- search: treks, and every stop and peak on them ---------- */
const plain=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’'“”.,()-]/g,' ').replace(/\s+/g,' ').trim();
const index=[];for(const t of TREKS){index.push({trek:t,name:t.name,own:plain(t.name),more:plain(`${t.place} ${t.also||''}`),sub:`${t.place}. ${Math.round(TREK_PREVIEWS[t.id].km)} km, ${t.days}`});
 for(const o of[...Object.values(t.stops),...t.peaks]){const[n,np,e]=o;index.push({trek:t,spot:n,name:n,told:plain(o.at(-1)),own:plain(n+' '+(t.lang=='en'?'':np)),more:plain(t.name),sub:`${nf(e)}, on ${/^(Inca|Annapurna|Tour|Markha|Valley|Kashmir)/.test(t.name)?'the ':''}${t.name}`})}}
const near1=(a,b)=>{if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;return a.slice(i+1)===b.slice(i+1)||a.slice(i+1)===b.slice(i)||a.slice(i)===b.slice(i+1)}; // one letter wrong, extra or missing
const fits=(w,text,loose)=>{const ws=text.split(' ');return ws.some(x=>x===w)?4:ws.some(x=>x.startsWith(w))?3:w.length>2&&text.includes(w)?2:loose&&w.length>4&&ws.some(x=>near1(w,x)||x.length>w.length&&near1(w,x.slice(0,w.length)))?1:0};
function search(q){const Q=plain(q),ws=Q.split(' ').filter(Boolean);if(!ws.length)return[];
 const run=loose=>index.map((o,i)=>{let s=0,own=0;for(const w of ws){const a=fits(w,o.own,loose),b=a?0:fits(w,o.more,loose),c=!a&&o.told&&w.length>2&&fits(w,o.told)>2?.6:0;if(!a&&!b&&!c)return null;own+=a||c;s+=a*2+Math.max(b,c)}if(o.spot&&!own)return null;if(o.own.startsWith(Q))s+=3;if(!o.spot)s+=2.5;return{o,s,i}}).filter(Boolean).sort((a,b)=>b.s-a.s||a.i-b.i).slice(0,20).map(x=>x.o);
 const r=run(false);return r.length?r:run(true)}
const qEl=$('#q'),hitsEl=$('#hits');let finding=false,hits=[],on=-1,peek=0;
const GROUPS=[['In the Indian Himalaya',t=>/India$/.test(t.place)],['In Nepal',t=>t.place=='Nepal'],['Further away',t=>!/India$|^Nepal$/.test(t.place)]];
function fill(){const q=qEl.value.trim();hitsEl.replaceChildren();hits=[];on=-1;qEl.removeAttribute('aria-activedescendant');
 const row=o=>{const li=document.createElement('li'),b=document.createElement('b'),s=document.createElement('span'),i=hits.length;li.className='hit';li.role='option';li.id='hit'+i;li.ariaSelected='false';b.textContent=o.name;s.textContent=o.sub;li.append(b,s);
  li.onpointermove=e=>{if(e.pointerType=='mouse')mark(i)};li.onclick=()=>take(i);hits.push({...o,li});hitsEl.append(li)};
 if(!q)for(const[h,f]of GROUPS){const li=document.createElement('li');li.className='head';li.role='presentation';li.textContent=h;hitsEl.append(li);index.filter(o=>!o.spot&&f(o.trek)).forEach(row)}
 else search(q).forEach(row);
 say.textContent=q&&!hits.length?`Nothing here is called “${q}”. Try a country, a mountain or a village.`:'';hitsEl.scrollTop=0;if(q&&hits.length)mark(0)}
function mark(i){if(i===on||!hits[i])return;hits[on]?.li.classList.remove('on');if(hits[on])hits[on].li.ariaSelected='false';on=i;const h=hits[i];h.li.classList.add('on');h.li.ariaSelected='true';qEl.setAttribute('aria-activedescendant',h.li.id);
 clearTimeout(peek);peek=setTimeout(()=>{if(finding&&!opening)choose(h.trek.id)},calm?500:240)} // the land behind becomes the trek you are looking at
const take=i=>{const h=hits[i];if(!h)return;mark(i);clearTimeout(peek);enter(h.trek.id,false,h.spot)};
function startFind(){if(finding||mode!='pick')return;endIntro();finding=true;stage.dataset.find='';fi.g=1;qEl.setAttribute('aria-expanded','true');tour.on=false;lab.classList.add('gone');morning();go(home(),calm?.01:1.3);fill()}
function endFind(quiet){if(!finding)return;finding=false;delete stage.dataset.find;fi.g=0;qEl.setAttribute('aria-expanded','false');qEl.removeAttribute('aria-activedescendant');clearTimeout(peek);qEl.value='';if(!opening)say.textContent='';qEl.blur();if(!quiet&&mode=='pick'){tour.s=0;tour.end=false;go(home(),calm?.01:1.3)}}
qEl.addEventListener('focus',startFind);qEl.addEventListener('pointerdown',startFind);qEl.addEventListener('input',()=>{startFind();opening=null;fill()});
qEl.addEventListener('keydown',e=>{const d={ArrowDown:1,ArrowUp:-1}[e.key];if(d&&hits.length){e.preventDefault();mark(on<0?(d>0?0:hits.length-1):(on+d+hits.length)%hits.length);hits[on].li.scrollIntoView({block:'nearest'})}else if(e.key=='Enter'){e.preventDefault();take(Math.max(0,on))}});
$('#clear').onclick=()=>{opening=null;endFind()};
pickEl.addEventListener('focusout',e=>{if(e.relatedTarget&&!pickEl.contains(e.relatedTarget)&&!opening)endFind()});
addEventListener('keydown',e=>{if(e.key=='Escape'&&finding){opening=null;endFind()}else if(e.key=='/'&&mode=='pick'&&!finding){e.preventDefault();qEl.focus()}});
visualViewport?.addEventListener('resize',()=>{if(vw<760)pickEl.style.maxHeight=finding?visualViewport.height-20+'px':''}); // stay above a phone's keyboard

/* ---------- frame ---------- */
let see=0,seeT=0,prev=performance.now(),shootT=3,shoot=1;const mp=V();
function frame(now){const dt=Math.min(.05,(now-prev)/1000);prev=now;const t=U.uTime.value+=calm?0:dt;
 if(intro<1){t0??=now;intro=clamp((now-t0)/4200);if(intro>=1&&sky.held==null)sky.a.s=.16}
 stepMorph(dt);
 if(next){const same=world&&next.l.id===world.l.id;if(!same)vis.g=0;if(same?morph.m>.5:morph.m>.74&&vis.v<.03){if(!same&&mode=='pick')names(false);place(next);next=null;if(!same)draw=0;vis.g=1}}
 U.uShow.value=vis.step(dt);if(vis.g&&draw<1)draw=calm?1:Math.min(1,draw+dt/3.4);drift(dt);{const w=tour.on?tour.t:draw>=1?1:sstep(0,1,draw),d=w-U.uDraw.value;U.uDraw.value=Math.abs(d)<.0005||w>=1&&d<.002?w:tour.on||tour.was>0?U.uDraw.value+d*(1-Math.exp(-dt*3.5)):w;tour.was=tour.on?1.5:Math.max(0,tour.was-dt)}
 if(mode=='pick'&&!calm&&!tour.on&&!tour.still&&!pts.size&&intro>=1)C.az.g+=dt*.016*Math.cos(t*.14);
 if(!world){placeCam(dt);U.uFar.value=C.d.v;placeSky(dt);paint();requestAnimationFrame(frame);return}
 if(walking){if(pause>0){pause-=dt;if(pause<=0&&open)hide()}else{const a=at.g,b=Math.min(1,a+dt*.92/(world.km*T.scale));const s=stops.find(o=>o.t>=a-1e-9&&o.t<b&&o!==walkB._s)||(b>=1&&stops.at(-1).t>.999?stops.at(-1):null);at.s=.35;at.g=b;if(s){walkB._s=s;show(s);pause=6.5}if(b>=1){setWalk(false);follow=true}}}else if(!pause)walkB._s=null;
 nameWalk();at.step(dt);const here=tour.on?U.uDraw.value:at.v;U.uAt.value=tour.on?0:at.v;trailAt(here,mp);me.position.copy(mp);me.material.uniforms.uMe.value=tour.on?vis.v*tour.fade:mode=='trek'?sstep(.0005,.004,at.v)*vis.v:0;
 if(follow){if((seeT-=dt)<0||!see){seeT=.2;see=clear(mp,soft(at.v),12,see)}go({x:mp.x,y:mp.y+.2,z:mp.z,az:see.az,el:see.el},scrub?.45:1);if(C.d.g>24||C.d.g<8)C.d.g=12}else see=0
 if(world.climb&&U.uNight.value>.05){const{lamps,lampP}=world;for(let i=0;i<lamps.length;i++){const q=world.climb.getPoint((lamps[i]+t*.0009)%1,pv);lampP.setXYZ(i,q.x,Math.max(q.y,yAt(q.x,q.z))+.03,q.z)}lampP.needsUpdate=true}
 $('#arc').classList.toggle('near',C.d.v<30);placeCam(dt);U.uFar.value=C.d.v*1.0;const e=placeSky(dt);
 shootT-=dt;if(shootT<0&&e<-.3&&!calm){shootT=5+Math.random()*9;shoot=0;const a=-.5-Math.random()*.5,r=Math.random()<.5?1:-1;S.uShootD.value.set(Math.cos(a)*r,Math.sin(a));S.uShoot.value.set(vw/vh*(.25+.5*Math.random()),.97,0);shoot=0}
 if(shoot<1){shoot+=dt*1.5;const v=S.uShoot.value;v.x+=S.uShootD.value.x*dt*.62;v.y+=S.uShootD.value.y*dt*.62;v.z=Math.sin(clamp(shoot)*Math.PI)*1.6}
 paint();if(mode!='trek'){if(!card.hidden)placeCard(dt);if(spots.length)placeLabels(dt);requestAnimationFrame(frame);return}
 placeLabels(dt);placeCard(dt);const{PE,TN}=world,hello=T.intro;
 pf.r.setAttribute('width',Math.max(0,pf.X(at.v)));pf.d.setAttribute('cx',pf.X(at.v));pf.d.setAttribute('cy',pf.Y(PE[Math.round(clamp(at.v)*TN)]));
 const near=stops.find(s=>Math.abs(s.t-at.v)<.004),wt=at.v<.001&&!open?hello:`${(at.v*world.km).toFixed(1)} of ${world.km.toFixed(0)} km, ${nf(near&&near.ele||Math.round(PE[Math.round(clamp(at.v)*TN)]*100)*10)}`;
 if(whereEl.textContent!==wt){whereEl.textContent=wt;prof.setAttribute('aria-valuenow',Math.round(at.v*100));prof.setAttribute('aria-valuetext',wt);for(const x of pf.t)x.classList.toggle('on',!!near&&stops[x.dataset.i]===near)}
 requestAnimationFrame(frame)}
function paint(){qMesh.material=mSky;R.setRenderTarget(null);R.clear();R.render(qScene,qCam);R.render(scene,cam)}
window.TREK_APP={sky,C,at,visit,choose,enter,leave,morph,R,tour,search,lands,startFind,endFind,get stops(){return stops},get peaks(){return peaks},get mode(){return mode},get land(){return L},endIntro}; // handy in the console
const want=location.hash.slice(1),first=lands[want]?want:tour.order[0];await loOf(first);
vw=stage.clientWidth;vh=stage.clientHeight;if(calm)sky.a.set(.62);else{sky.a.s=1.9;sky.a.g=.62}
choose(first);fit();if(lands[want])enter(want,true);
$('#load').classList.add('off');requestAnimationFrame(n=>{prev=n;frame(n)});
for(const t of TREKS)await loOf(t.id); // the rest of the small landscapes, ready for the search
})().catch(e=>{console.error(e);document.querySelector('#load').textContent='The map could not load. Check your connection, then reload the page.'});
