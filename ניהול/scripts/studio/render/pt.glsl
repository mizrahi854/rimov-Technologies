#version 300 es
precision highp float; precision highp int;
uniform vec2 R; uniform int M,SC,FR; uniform mat3 A1,A2; uniform vec3 T1,T2; uniform float LID,CAM,FOV; out vec4 O;
uint sd;float rnd(){sd=sd*747796405u+2891336453u;uint w=((sd>>((sd>>28u)+4u))^sd)*277803737u;w=(w>>22u)^w;return float(w)/4294967296.;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*h*k/6.;}
float rr2(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float slab(float d,float h,float e){vec2 w=vec2(d,h)+e;return min(max(w.x,w.y),0.)+length(max(w,0.))-e;}
float rc(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 ba=b-a;float l2=dot(ba,ba),rr=r1-r2,a2=l2-rr*rr,il2=1./l2;vec3 pa=p-a;float y=dot(pa,ba),z=y-l2;vec3 xx=pa*l2-ba*y;float x2=dot(xx,xx),y2=y*y*l2,z2=z*z*l2;float k=sign(rr)*rr*rr*x2;if(sign(z)*a2*z2>k)return sqrt(x2+z2)*il2-r2;if(sign(y)*a2*y2<k)return sqrt(x2+y2)*il2-r1;return (sqrt(x2*a2*il2)+y*rr)*il2-r1;}
float h31(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
// ---- laptop: x width, y up, z to the user. base top at y=.05
const vec3 KW=vec3(1.335,.62,-.36); // keyboard well half x, half z, centre z
vec3 toLid(vec3 p){vec3 q=p-vec3(0,.045,-1.03);float c=cos(LID),s=sin(LID);return vec3(q.x,q.z*c+q.y*s,q.z*s-q.y*c);} // y along the lid, z out of the screen
float key(vec2 k){ // k in well space, 0..1 rows
 float rows=6.,ch=2.*KW.y/rows;float r=clamp(floor((k.y+KW.y)/ch),0.,rows-1.);float cy=(r+.5)*ch-KW.y;float n=14.;float cw=2.*KW.x/n;float off=0.;
 float ci=clamp(floor((k.x+KW.x)/cw),0.,n-1.);float cx=(ci+.5)*cw-KW.x;float hw=cw*.5-.0125;
 if(r==rows-1.){if(ci>=4.&&ci<9.){cx=(6.5)*cw-KW.x;hw=2.5*cw-.0125;}}
 else if(r==2.||r==3.||r==4.){if(ci<2.&&r>=3.){cx=cw-KW.x;hw=cw-.0125;}if(ci>=12.&&r>=3.){cx=13.*cw-KW.x;hw=cw-.0125;}}
 return rr2(vec2(k.x-cx,k.y-cy),vec2(hw,ch*.5-.0125),.022);}
float base(vec3 p){float d=slab(rr2(p.xz,vec2(1.52,1.06),.13),abs(p.y)-.05,.018);
 if(p.y>.02&&d<.05){float w=rr2(p.xz-vec2(0,KW.z),KW.xy+.02,.035);d=max(d,-max(w,.036-p.y));d=min(d,slab(key(p.xz-vec2(0,KW.z)),abs(p.y-.036)-.009,.004));
  float tp=abs(rr2(p.xz-vec2(0,.65),vec2(.63,.33),.035));d=max(d,-max(tp-.0035,.044-p.y));
  }
 d=max(d,-slab(rr2(p.xz-vec2(0,1.07),vec2(.2,.03),.025),.022-p.y,.004)); // thumb scoop
 return d;}
float lid(vec3 p){vec3 q=toLid(p);return slab(rr2(q.xy-vec2(0,1.035),vec2(1.52,1.035),.13),abs(q.z+.004)-.026,.012);}
float hinge(vec3 p){vec3 q=p-vec3(0,.045,-1.035);return max(length(q.yz)-.03,abs(q.x)-1.28);}
float lap(vec3 p){float bb=length(p-vec3(0,.7,-.2))-2.75;if(bb>.3)return bb;return min(min(base(p),lid(p)),hinge(p));}
// ---- hand and phone
float phone(vec3 p){float d=rr2(p.xy,vec2(.355,.735),.115);d=slab(d,abs(p.z)-.04,.016);return d;}
float btn(vec3 p){vec3 q=vec3(abs(p.x)-.357,p.y-(p.x<0.?.27:.33),p.z);float s=(p.x<0.)?.075:.055;float a=slab(rr2(q.yz,vec2(p.x<0.?.075:.1,.012),.01),abs(q.x)-.006,.003);if(p.x>0.)a=min(a,slab(rr2(q.yz+vec2(.23,0),vec2(.055,.012),.01),abs(q.x)-.006,.003));return a;}
struct F{vec3 k,p,d,t;float r;};
F fin(int i){
 if(i==0)return F(vec3(.10,.00,-.24),vec3(.41,.13,-.17),vec3(.462,.165,.0),vec3(.385,.185,.088),.073);
 if(i==1)return F(vec3(.12,-.17,-.25),vec3(.445,-.055,-.17),vec3(.495,-.02,.005),vec3(.398,.0,.092),.077);
 if(i==2)return F(vec3(.11,-.34,-.24),vec3(.435,-.24,-.165),vec3(.487,-.21,.005),vec3(.395,-.19,.092),.073);
 return F(vec3(.07,-.50,-.22),vec3(.395,-.415,-.15),vec3(.447,-.385,.0),vec3(.372,-.365,.082),.062);}
const vec3 H0=vec3(-.15,-.64,-.21),H1=vec3(-.375,-.33,-.12),H2=vec3(-.452,-.02,.015),H3=vec3(-.418,.20,.075);
float nailAt(vec3 p,vec3 a,vec3 t,float r,vec3 up){vec3 x=normalize(t-a);vec3 z=normalize(up-x*dot(up,x));vec3 y=cross(z,x);vec3 q=p-(t+z*r*.52-x*r*.05);q=vec3(dot(q,x),dot(q,y),dot(q,z));return length(q/vec3(r*1.02,r*.72,r*.5))-1.;}
float nails(vec3 p){float n=1e3;for(int i=0;i<4;i++){F f=fin(i);n=min(n,nailAt(p,f.d,f.t,f.r*.80,vec3(.75,.1,.75)));}return min(n,nailAt(p,H2,H3,.066,vec3(-.75,.1,.7)));}
float hand(vec3 p){
 float bb=length(p-vec3(.0,-.3,-.1))-.95;if(p.y>-.6&&bb>.2)return bb;
 vec3 q0=p-vec3(-.05,-.44,-.245);vec3 qb=abs(q0)-vec3(.27,.30,.10)+.095;float palm=length(max(qb,0.))+min(max(qb.x,max(qb.y,qb.z)),0.)-.095;
 vec3 q=p;q.z=(p.z+.25)*1.28-.25;
 float w=rc(q,vec3(-.05,-.68,-.25),vec3(-.15,-1.02,-.26),.235,.178);
 w=smin(w,rc(q,vec3(-.15,-1.02,-.26),vec3(-.95,-2.7,-.30),.178,.32),.12);
 float d=smin(palm,w,.18);
 float th=rc(p,H0,H1,.185,.110);
 th=smin(th,rc(p,H1,H2,.106,.080),.035);
 th=smin(th,rc(p,H2,H3,.081,.064),.02);
 
 d=smin(d,th,.13);
 for(int i=0;i<4;i++){F f=fin(i);float g=rc(p,f.k,f.p,f.r*1.25,f.r*1.04);g=smin(g,rc(p,f.p,f.d,f.r*1.04,f.r*.95),.025);g=smin(g,rc(p,f.d,f.t,f.r*.95,f.r*.80),.02);
  // creases where the fingers bend
  vec3 x1=normalize(f.d-f.p),x2=normalize(f.t-f.d);g+=.0032*exp(-pow(dot(p-f.d,x2)/.007,2.))+.002*exp(-pow((dot(p-f.d,x2)+.022)/.006,2.))+.003*exp(-pow(dot(p-f.p,x1)/.009,2.));
  d=(p.x>.2)?smin(d,g,.02):smin(d,g,.07);}
 vec3 xt=normalize(H3-H2);d+=.0018*exp(-pow(dot(p-H2,xt)/.007,2.))*smoothstep(.12,.08,length(p-H2))+.0022*exp(-pow((dot(p-H2,xt)-.03)/.007,2.))*smoothstep(.12,.08,length(p-H2));
 // tendons and the crease of the wrist
 d+=.0018*exp(-pow((p.y+.93+.12*p.x+.012*sin(p.x*14.))/.010,2.))+.001*exp(-pow((p.y+.985+.1*p.x)/.009,2.));d-=.006*exp(-pow((p.x+.17)/.02,2.))*smoothstep(-.8,-1.,p.y);
 float n=nails(p);d+=.004*exp(-pow((n-.02)/.09,2.))-.0045*(1.-smoothstep(-.14,-.02,n));
 return max(d,-(phone(p)-.002))*.85;}
vec3 L1(vec3 p){return transpose(A1)*(p-T1);} vec3 L2(vec3 p){return transpose(A2)*(p-T2);}
vec3 HL(vec3 p){p=L1(p);p.x=-p.x;return p;}
float map(vec3 p){if(SC==2){vec3 q=HL(p);float f=min(phone(q),btn(q));return min(hand(q),f);}float d=lap(L1(p));if(SC==0)d=min(d,lap(L2(p)));return d;}
vec3 nrm(vec3 p){vec2 e=vec2(.0007,-.0007);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
// ---- studio: softboxes on the sphere of directions
float box(vec3 d,vec3 c,vec3 u,vec2 s,float f){c=normalize(c);float z=dot(d,c);if(z<=0.)return 0.;vec3 x=normalize(cross(u,c)),y=cross(c,x);vec2 q=abs(vec2(dot(d,x),dot(d,y))/z)-s;return smoothstep(f,0.,max(q.x,q.y));}
vec3 env(vec3 d){
 if(SC==0){vec3 c=mix(vec3(.10),vec3(.42),smoothstep(-.6,.9,d.y));c+=vec3(5.2)*box(d,vec3(-.35,1.,.35),vec3(0,0,1),vec2(.75,.5),.35);c+=vec3(3.2)*box(d,vec3(1.,.25,.25),vec3(0,1,0),vec2(.28,.9),.2);c+=vec3(2.2)*box(d,vec3(-1.,.15,-.1),vec3(0,1,0),vec2(.35,.9),.3);c+=vec3(1.1)*box(d,vec3(.1,.15,1.),vec3(0,1,0),vec2(.9,.35),.5);return c;}
 if(SC==1){vec3 c=mix(vec3(.025),vec3(.10,.105,.125),smoothstep(-.4,.9,d.y));c+=vec3(3.0,3.1,3.4)*box(d,vec3(-.8,.75,.25),vec3(0,1,0),vec2(.4,.7),.35);c+=vec3(3.6)*box(d,vec3(1.,.3,-.25),vec3(0,1,0),vec2(.18,1.),.15);c+=vec3(1.5)*box(d,vec3(-.1,-.35,1.),vec3(0,1,0),vec2(.7,.2),.4);c+=vec3(1.6)*box(d,vec3(-1.,-.4,-.1),vec3(0,1,0),vec2(.3,.6),.3);return c;}
 vec3 c=mix(vec3(.14,.145,.17),vec3(.42,.43,.47),smoothstep(-.8,.8,d.y));c+=vec3(5.4,5.2,4.9)*box(d,vec3(-.75,.75,.75),vec3(0,1,0),vec2(.5,.5),.35);c+=vec3(3.4,3.3,3.3)*box(d,vec3(1.,.15,-.05),vec3(0,1,0),vec2(.3,.9),.3);return c;}
vec3 cosd(vec3 n){float a=6.2831853*rnd(),z=2.*rnd()-1.;vec3 s=vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z);return normalize(n+s*.999);}
vec3 ggx(vec3 n,vec3 v,float a){float u=rnd(),f=6.2831853*rnd();float c=sqrt((1.-u)/(1.+(a*a-1.)*u)),s=sqrt(1.-c*c);vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),b=cross(n,t);vec3 h=normalize(t*cos(f)*s+b*sin(f)*s+n*c);return reflect(-v,h);}
bool march(vec3 o,vec3 d,float t0,float tm,out vec3 p){float t=t0;for(int i=0;i<240;i++){p=o+d*t;float h=map(p);if(h<.00035+.00004*t){return true;}t+=h*.92;if(t>tm)return false;}return false;}
bool screenLap(vec3 q){vec3 l=toLid(q);if(l.z<.012||l.y<.02)return false;float s=rr2(l.xy-vec2(0,1.095),vec2(1.472,.92),.05);float notch=rr2(l.xy-vec2(0,2.02),vec2(.19,.075),.03);return s<0.&&notch>0.;}
void main(){
 sd=uint(gl_FragCoord.x)*1973u+uint(gl_FragCoord.y)*9277u+uint(FR)*26699u+1u;rnd();rnd();
 vec2 j=vec2(rnd(),rnd())+vec2(rnd(),rnd())-1.;j*=.75;vec2 u=(gl_FragCoord.xy+j-.5*R)/R.y;
 vec3 ro=vec3(0,0,CAM),rd=normalize(vec3(u*FOV,-1.));vec3 col=vec3(0),thr=vec3(1);vec3 p;
 for(int b=0;b<5;b++){
  if(!march(ro,rd,b==0?CAM-4.6:.004,b==0?CAM+5.:7.,p)){if(b==0){O=vec4(0);return;}col+=thr*env(rd);break;}
  vec3 n=nrm(p),v=-rd;if(dot(n,v)<0.)n=normalize(n+v*(.02-dot(n,v)));vec3 al=vec3(.5);float ro_=.4,F0=.04;bool metal=false,skin=false,scr=false;
  if(SC==2){vec3 q=HL(p);float ph=min(phone(q),btn(q));
   if(ph<hand(q)){bool front=q.z>.0385&&rr2(q.xy,vec2(.345,.725),.105)<0.;
    if(front){scr=rr2(q.xy,vec2(.331,.711),.092)<0.;al=vec3(.004);ro_=.05;}else{metal=true;al=vec3(.50,.49,.48);ro_=.22;float ant=abs(abs(q.y)-.52);if(ant<.006)al*=.55;}}
   else{skin=true;float nb=nails(q);float isn=1.-smoothstep(-.09,-.02,nb);
    float m=noise(q*11.)*.6+noise(q*31.)*.4;al=mix(vec3(.50,.245,.145),vec3(.40,.165,.095),m*.8);float tip=1e3;for(int i=0;i<4;i++){F f=fin(i);tip=min(tip,min(length(q-f.t),length(q-f.d)));}tip=min(tip,min(length(q-H3),length(q-H2)));al=mix(al,vec3(.54,.20,.13),.5*smoothstep(.15,.03,tip));
    al*=.93+.14*noise(q*170.);al=mix(al,vec3(.62,.33,.25),isn*.85);if(nb>-.02&&nb<.12)al*=.86;ro_=mix(.46,.17,isn);F0=mix(.032,.05,isn);
    vec3 e=vec3(.001,0,0);float k=130.;vec3 g=vec3(noise((q+e.xyy)*k)-noise((q-e.xyy)*k),noise((q+e.yxy)*k)-noise((q-e.yxy)*k),noise((q+e.yyx)*k)-noise((q-e.yyx)*k));g+=.6*vec3(noise((q+e.xyy)*48.)-noise((q-e.xyy)*48.),noise((q+e.yxy)*48.)-noise((q-e.yxy)*48.),noise((q+e.yyx)*48.)-noise((q-e.yyx)*48.));g.x=-g.x;n=normalize(n-(A1*g)*.2*(1.-isn));}
  }else{vec3 q=L1(p);bool two=false;if(SC==0){vec3 q2=L2(p);if(lap(q2)<lap(q)){q=q2;two=true;}}
   float bd=base(q),ld=lid(q);metal=true;al=(SC==1)?vec3(.30,.305,.325):vec3(.63,.635,.65);ro_=.33;
   if(hinge(q)<min(bd,ld)){metal=false;al=vec3(.01);ro_=.3;}
   else if(ld<bd){vec3 l=toLid(q);if(l.z>.0155&&rr2(l.xy-vec2(0,1.035),vec2(1.503,1.018),.118)<0.){metal=false;al=vec3(.0035);ro_=.06;scr=!two&&screenLap(q);if(two)al=vec3(.004);}}
   else{float w=rr2(q.xz-vec2(0,KW.z),KW.xy+.018,.034);if(w<0.&&q.y>.02){metal=false;al=vec3(.012);ro_=.42;}
    // ports on both sides
    if(abs(q.x)>1.505&&abs(q.y)<.028){float s=1e3;s=min(s,rr2(vec2(q.z+.78,q.y),vec2(.085,.014),.013));s=min(s,rr2(vec2(q.z+.50,q.y),vec2(.052,.017),.016));s=min(s,rr2(vec2(q.z+.33,q.y),vec2(.052,.017),.016));s=min(s,length(vec2(q.z+.16,q.y))-.021);if(s<0.){metal=false;al=vec3(.004);ro_=.5;}}
    if(q.y>.03&&q.y<.0445&&w>0.&&q.z<1.){al*=.45;}
    // speaker holes
    if(q.y>.045&&abs(abs(q.x)-1.425)<.045&&abs(q.z-KW.z)<.6){vec2 g=fract(q.xz*46.)-.5;if(length(g)<.24)al*=.35;}}}
  if(M==1){O=vec4(vec3(scr?1.:0.),1.);return;}
  if(b==0&&scr){O=vec4(.012,.012,.012,1.);return;}
  float nv=max(dot(n,v),.001);
  if(metal){vec3 d2=ggx(n,v,ro_*ro_);if(dot(d2,n)<=0.)d2=reflect(d2,n);vec3 h=normalize(d2+v);float fr=pow(1.-max(dot(h,v),0.),5.);thr*=al+(1.-al)*fr;rd=d2;ro=p+n*.0012;}
  else{float fr=F0+(1.-F0)*pow(1.-nv,5.)*(1.-ro_*.7);float ps=clamp(fr*2.5,.12,.75);
   if(rnd()<ps){vec3 d2=ggx(n,v,ro_*ro_);if(dot(d2,n)<=0.)break;thr*=fr/ps;rd=d2;ro=p+n*.0012;}
   else{thr*=al*(1.-fr)/(1.-ps);
    if(skin){// light travels under the skin: leave from a nearby point, red goes the furthest
     float c=rnd();vec3 ch=c<.4?vec3(1,0,0)/.4:c<.7?vec3(0,1,0)/.3:vec3(0,0,1)/.3;float rad=c<.4?.030:c<.7?.012:.007;float r=-log(1.-rnd()*.98)*rad,a=6.2831853*rnd();vec3 t=normalize(cross(n,abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0))),bt=cross(n,t);vec3 s=p+(t*cos(a)+bt*sin(a))*r;vec3 ns=nrm(s);s-=ns*map(s);ns=nrm(s);thr*=mix(vec3(1),ch,b==0?1.:0.);p=s;n=ns;}
    rd=cosd(n);ro=p+n*.0015;}}
  if(b>1){float q=min(.95,max(thr.r,max(thr.g,thr.b)));if(rnd()>q)break;thr/=q;}
 }
 col=min(col,vec3(9.));O=vec4(col,1.);}
