// GLSL. Colours are painted directly in display space: one palette per time of day tints sky, mist and mountains together.
window.SH=(()=>{
const quad=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const field=`
uniform highp sampler2D uH;uniform vec2 uSize;uniform float uBase,uEx;
float km(vec2 u){vec4 t=texture2D(uH,u);return t.r+t.g;}
float Y(vec2 u){return (km(u)-uBase)*uEx;}`;


/* the air: gradient plus soft glow. Terrain and mist fade into exactly this, so nothing has a hard edge */
const air=`
uniform vec2 uRes,uSun,uMoon;uniform float uHor,uSunUp,uMoonUp,uNight,uDusk,uR,uTime;uniform vec3 uTop,uMid,uLow,uMist,uSunC;
vec3 scr(vec3 a,vec3 b){return 1.-(1.-a)*(1.-clamp(b,0.,1.));}
vec3 air(vec2 p){float y=(p.y-uHor)/(1.-uHor);
 vec3 c=mix(uLow,uMid,smoothstep(.0,.52,y));c=mix(c,uTop,smoothstep(.30,1.12,y));c=mix(c,uMist,smoothstep(.04,-.62,y));
 float s=length((p-uSun)*vec2(.86,1.)),m=length(p-uMoon),u=smoothstep(-.22,.06,uSunUp),v=smoothstep(-.14,.10,uMoonUp)*uNight;
 c=scr(c,uSunC*vec3(1.,1.-.30*uDusk,1.-.45*uDusk)*u*((.15+.13*uDusk)*exp(-s*(3.0-1.0*uDusk))+.20*exp(-s*8.5)));
 return scr(c,vec3(.52,.64,.98)*v*(.20*exp(-m*3.2)+.26*exp(-m*11.)));}
float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}`;

const sky=`
precision highp float;varying vec2 vUv;uniform float uTurn,uPhase,uSunHold,uMoonHold;uniform vec3 uShoot;uniform vec2 uShootD;uniform sampler2D uNoise;
${air}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float stars(vec2 p,float s,float d){p*=s;vec2 i=floor(p),f=fract(p)-.5;float r=h21(i);if(r>d)return 0.;
 vec2 o=(vec2(h21(i+7.1),h21(i+3.7))-.5)*.7;float m=pow(h21(i+9.2),7.);float tw=.78+.22*sin(uTime*(1.+2.*h21(i+1.3))+r*600.);
 return smoothstep(.050+.055*m,0.,length(f-o))*(.30+1.*m)*tw;}
void main(){vec2 p=gl_FragCoord.xy/uRes.y;float y=(p.y-uHor)/(1.-uHor);vec3 c=air(p);
 vec2 ds=p-uSun,dm=p-uMoon;float rs=length(ds),rm=length(dm);
 if(uNight>.01){vec2 q=p-vec2(uRes.x/uRes.y*.5,uHor+.30);float a=uTurn*.5,ca=cos(a),sa=sin(a);q=mat2(ca,-sa,sa,ca)*q;
  float band=exp(-pow(dot(q,vec2(.62,.78))*3.4+.5*(texture2D(uNoise,q*.4).r-.5),2.));float dust=texture2D(uNoise,q*.9+.3).r*texture2D(uNoise,q*2.3).g;
  float st=stars(q,30.,.30)+stars(q+4.,62.,.24+.3*band)*.8+stars(q+9.,115.,.18+.5*band)*.6;
  float f=smoothstep(.0,.5,y)*uNight*smoothstep(uR*1.1,uR*6.,rm);
  c=scr(c,(vec3(.88,.93,1.)*st+vec3(.30,.34,.62)*band*dust*.62)*f);
  vec2 sp=p-uShoot.xy;float al=dot(sp,uShootD),pe=abs(dot(sp,vec2(-uShootD.y,uShootD.x)));
  c=scr(c,vec3(.95)*uShoot.z*smoothstep(.0013,0.,pe)*smoothstep(-.18,0.,al)*step(al,0.)*uNight);}
 float aa=1.5/uRes.y;
 // sun: one quiet disc
 float us=smoothstep(-.16,-.02,uSunUp),R=uR*(1.+.05*uSunHold);
 c=scr(c,uSunC*us*(.10+.20*uSunHold)*exp(-max(rs-R,0.)*13.));
 vec3 sd=mix(uSunC,vec3(1.),.74-.10*uDusk);sd=mix(sd,uLow,smoothstep(.0,-1.3,ds.y/R)*.35*uDusk);
 c=mix(c,sd,smoothstep(R+aa,R-aa,rs)*us);
 // moon at today's real phase
 float um=smoothstep(-.16,-.02,uMoonUp),rr=uR*.86*(1.+.05*uMoonHold);vec2 m=dm/rr;float r2=dot(m,m);
 c=scr(c,vec3(.55,.66,1.)*um*uNight*.22*uMoonHold*exp(-max(rm-rr,0.)*14.));
 if(r2<1.1){vec3 n=vec3(m,sqrt(max(0.,1.-r2)));vec2 s=n.xy/(1.+n.z)*.2+.41;
  float ma=smoothstep(.38,.68,texture2D(uNoise,s*1.05).r),cr=texture2D(uNoise,s*4.1).g;
  vec3 al=mix(vec3(.97,.96,.93),vec3(.70,.73,.82),ma)*(.92+.12*cr);float ph=uPhase*6.28318;
  float lit=smoothstep(-.10,.30,dot(n,normalize(vec3(sin(ph),.08,-cos(ph)))));
  c=mix(c,mix(mix(c,vec3(.30,.36,.58),.35),al,lit),smoothstep(rr+aa,rr-aa,rm)*um*mix(.35,1.,uNight));}
 c+=(grain(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014;gl_FragColor=vec4(c,1.);}`;

/* soft terrain shadows, marched over the height field into a small texture whenever the light moves */
const light=`
precision highp float;varying vec2 vUv;uniform vec3 uL;uniform float uPeak;${field}
void main(){float s=1.;if(uL.y<.002){gl_FragColor=vec4(0.);return;}
 vec3 p=vec3((vUv.x-.5)*uSize.x,Y(vUv)+.03,(vUv.y-.5)*uSize.y);float t=.07,top=(uPeak-uBase)*uEx;
 for(int i=0;i<72;i++){vec3 q=p+uL*t;vec2 u=q.xz/uSize+.5;if(q.y>top||u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;
  float d=q.y-Y(u);s=min(s,.5+11.*d/t);if(s<.0)break;t+=clamp(abs(d)*.42,.045+t*.012,1.4);}
 s=clamp(s,0.,1.);gl_FragColor=vec4(s*s*(3.-2.*s));}`;
const ao=`
precision highp float;varying vec2 vUv;${field}
void main(){float y=Y(vUv),o=0.;for(int i=0;i<12;i++){float a=float(i)*.5236,m=0.;vec2 d=vec2(cos(a),sin(a));
  for(int j=1;j<=9;j++){float r=.07*pow(1.62,float(j));vec2 u=vUv+d*r/uSize;m=max(m,(Y(clamp(u,0.,1.))-y)/r);}
  o+=m/sqrt(1.+m*m);}
 gl_FragColor=vec4(1.-o/12.);}`;


const terrV=`
${field}
varying vec2 vUv;varying float vD;void main(){vUv=uv;vec4 m=viewMatrix*vec4((uv.x-.5)*uSize.x,Y(uv),(uv.y-.5)*uSize.y,1.);vD=-m.z;gl_Position=projectionMatrix*m;}`;
const terrF=`
precision highp float;varying vec2 vUv;varying float vD;
uniform sampler2D uMask,uLight,uAo,uNoise;uniform vec3 uL,uShade,uTone,uLit,uVale;uniform float uDir,uAmb,uGlow,uFar,uIce,uSteep,uEdge,uIso;uniform vec2 uBand,uTexel;${field}${air}
float iso(float v,float w){float f=fwidth(v);return (1.-smoothstep(w*.5,w*.5+1.2,abs(fract(v-.5)-.5)/f))*smoothstep(.42,.10,f);}
void main(){
 vec4 T=texture2D(uH,vUv);float hk=T.r+T.g,h=hk*uBand.x+uBand.y;vec3 n=normalize(vec3(T.b,1.,T.a));
 float ny=1./sqrt(1.+dot(T.ba,T.ba)*uSteep*uSteep);
 vec3 k=texture2D(uMask,vUv).rgb;float sh=texture2D(uLight,vUv).r,ao=texture2D(uAo,vUv).r;
 float nz=texture2D(uNoise,vUv*vec2(7.,9.)).r-.5,nf=texture2D(uNoise,vUv*vec2(31.,41.)).g-.5;float hh=h+nz*.5+nf*.15;
 // how much light each kind of ground returns
 float a=mix(.56,.64,smoothstep(3.4,5.2,hh));a=mix(a,.50,smoothstep(.66,.42,ny)*.8);a=mix(a,.40,k.b);
 float snow=max(smoothstep(5.0,6.0,hh)*smoothstep(.28,.55,ny+(h-6.)*.05),k.r*smoothstep(uIce,uIce+.7,hh)*.92);a=mix(a,1.,snow);a*=1.+nf*.07;
 float v=a*((.55+.45*n.y)*mix(ao*ao,1.,.10)*uAmb+max(dot(n,uL),0.)*sh*uDir);
 v+=uGlow*smoothstep(5.2,8.2,h)*(.35+.65*max(0.,dot(n,normalize(vec3(uL.x,.35,uL.z)))))*a;
 v=v/(1.+max(0.,v-.75)*.42);v=clamp(v,0.,1.);
 vec3 c=v<.5?mix(uShade,uTone,smoothstep(0.,1.,v*2.)*.5+v):mix(uTone,uLit,mix(smoothstep(0.,1.,v*2.-1.),v*2.-1.,.5));
 float low=smoothstep(5.1,3.0,hh)*(1.-snow);c=mix(c,uVale*(.26+1.18*v),low*(.62+.2*k.b));
 c=mix(c,mix(uMid,uLit,.25),smoothstep(.3,.75,k.g)*.38);
 // contours: every 100 m, heavier every 500 m
 vec2 e=uTexel;float hs=(km(vUv+e)+km(vUv-e)+km(vUv+vec2(e.x,-e.y))+km(vUv+vec2(-e.x,e.y)))*.2+hk*.2;
 float ln=max(iso(hs*10.*uIso,.35)*.20,iso(hs*2.*uIso,.8)*.40)*(1.-.3*uNight);c=mix(c,mix(uShade,mix(uTone,uLit,.55),uNight*.85),ln);
 // air: distance, valley mist, and a border that melts away
 vec2 q=min(vUv,1.-vUv)*uSize;float ed=smoothstep(.15,uEdge,min(q.x,q.y)+nz*1.6*smoothstep(0.,1.5,min(q.x,q.y)));ed*=mix(ed,1.,.25);if(ed<.05)discard;
 float f=1.-exp(-max(0.,vD-uFar*.80)*.017);f=1.-(1.-min(f,.80))*(1.-.30*smoothstep(3.9,2.2,h))*ed;
 c=mix(c,air(gl_FragCoord.xy/uRes.y),f);c+=(grain(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.018;
 gl_FragColor=vec4(c,1.);}`;

/* mist: thin sheets that pool in the valleys and drift */
const mistV=`varying vec3 vP;varying float vD;void main(){vP=position;vec4 m=viewMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}`;
const mistF=`precision highp float;varying vec3 vP;varying float vD;uniform sampler2D uNoise;uniform float uLayer,uFar;uniform vec3 uLit;${field}${air}
void main(){vec2 u=vP.xz/uSize+.5;vec2 o=max(abs(vP.xz)-uSize*.5+1.5,0.);float out1=length(o);
 float g=out1>1.5?-9.:Y(clamp(u,0.,1.));float soft=smoothstep(.0,.75,vP.y-g);
 vec2 p=vP.xz*.021+uLayer*.37;float v=texture2D(uNoise,p+uTime*.0016).r*.65+texture2D(uNoise,p*2.7-uTime*.0021).g*.35;
 float al=smoothstep(.34,.80,v)*soft*(.62-.10*uLayer)*exp(-out1*.045)*smoothstep(2.,9.,vD);
 vec2 s=gl_FragCoord.xy/uRes.y;float ins=smoothstep(1.,7.,min(uSize.x*.5-abs(vP.x),uSize.y*.5-abs(vP.z)));vec3 c=mix(air(s),uLit,(.20-.06*uNight)*ins);gl_FragColor=vec4(c,al*ins*(1.-.35*uNight));}`;

/* trail ribbon with constant on-screen width */
const lineV=`attribute vec3 prev,next;attribute float side,t;uniform vec2 uRes;uniform float uW,uLift;varying float vT,vS;
void main(){vec4 a=projectionMatrix*viewMatrix*vec4(prev,1.),b=projectionMatrix*viewMatrix*vec4(position,1.),c=projectionMatrix*viewMatrix*vec4(next,1.);
 vec2 A=a.xy/max(a.w,.01),C=c.xy/max(c.w,.01);vec2 d=(C-A)*uRes;d=length(d)>1e-4?normalize(d):vec2(1.,0.);
 b.xy+=vec2(-d.y,d.x)/uRes*side*uW*b.w;b.z-=uLift*b.w;vT=t;vS=side;gl_Position=b;}`;
const lineF=`precision highp float;varying float vT,vS;uniform float uAt,uDraw,uGhost,uCase,uW,uShow,uDash;uniform vec3 uAcc,uWay,uShade;
void main(){if(vT>uDraw)discard;vec3 c=mix(uWay,uAcc,step(vT,uAt));float al=1.;
 if(uCase>.5){c=uShade;al=.34*smoothstep(1.,.0,abs(vS));}else al=smoothstep(1.,1.-1.6/uW,abs(vS));
 if(uGhost>.5)al*=.38*smoothstep(.35,.5,abs(fract(vT*uDash)-.5)*2.);gl_FragColor=vec4(c,al*uShow);}`;

/* village windows and climbers' headlamps */
const dotV=`attribute float rnd;uniform float uPx,uNight,uTime,uHead;varying float vA;void main(){vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_Position.z-=.0012*gl_Position.w;
 float on=smoothstep(rnd*.55+.2,rnd*.55+.42,uNight);float fl=uHead>.5?.7+.3*sin(uTime*3.+rnd*40.):.88+.12*sin(uTime*1.7+rnd*90.);vA=on*fl;
 gl_PointSize=uPx*clamp((uHead>.5?150.:100.)/-m.z,uHead>.5?4.:2.4,13.)*(.7+.6*rnd);}`;
const dotF=`precision highp float;varying float vA;uniform vec3 uC;uniform float uShow;void main(){float d=length(gl_PointCoord-.5)*2.;float g=exp(-d*d*5.)*.45+smoothstep(.36,.10,d)*.9;gl_FragColor=vec4(uC,1.)*g*vA*uShow*smoothstep(1.,.8,d);}`;
const meV=`uniform float uPx;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(0.,0.,0.,1.);gl_Position.z=-gl_Position.w*.99;gl_PointSize=52.*uPx;}`;
const meF=`precision highp float;uniform float uTime,uMe;uniform vec3 uAcc;void main(){float d=length(gl_PointCoord-.5)*2.;float p=fract(uTime*.38);
 float halo=(1.-smoothstep(.0,mix(.28,.98,p),d))*(1.-p)*.55;float rim=smoothstep(.31,.26,d),core=smoothstep(.20,.15,d);
 gl_FragColor=vec4(mix(mix(uAcc,vec3(1.),rim),uAcc,core),max(rim,halo)*uMe);}`;
/* one landscape turning into another: the change spreads out from the middle, and the land dips as it goes */
const wave=`
precision highp float;varying vec2 vUv;uniform highp sampler2D uA,uB;uniform sampler2D uNoise;uniform float uM;
float k(){float r=length(vUv-.5)*1.2+texture2D(uNoise,vUv*1.3).r*.22;return smoothstep(0.,1.,clamp(uM*1.9-r*.85,0.,1.));}`;
const morphH=`${wave}
uniform vec4 uS;uniform vec2 uT;
void main(){vec4 a=texture2D(uA,vUv),b=texture2D(uB,vUv);float t=k(),dip=1.-.42*sin(t*3.14159);
 float y=mix((a.r+a.g-uS.x)*uS.y,(b.r+b.g-uS.z)*uS.w,t)*dip,h=max(0.,y/uT.y+uT.x),c=floor(h*16.)/16.;
 gl_FragColor=vec4(c,h-c,mix(a.ba,b.ba,t)*dip);}`;
const morphM=`${wave}
void main(){gl_FragColor=mix(texture2D(uA,vUv),texture2D(uB,vUv),k());}`;
const copy=`precision highp float;varying vec2 vUv;uniform highp sampler2D uA;void main(){gl_FragColor=texture2D(uA,vUv);}`;
return{morphH,morphM,copy,quad,sky,light,ao,terrV,terrF,mistV,mistF,lineV,lineF,dotV,dotF,meV,meF};
})();
