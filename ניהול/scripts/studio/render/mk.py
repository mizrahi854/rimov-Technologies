import os,json,sys,numpy as np
D=os.path.dirname(os.path.abspath(__file__))+'/'
name,W,H,N=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
c,s=np.cos,np.sin; r=np.radians
rx=lambda a:np.array([[1,0,0],[0,c(a),-s(a)],[0,s(a),c(a)]]); ry=lambda a:np.array([[c(a),0,s(a)],[0,1,0],[-s(a),0,c(a)]]); rz=lambda a:np.array([[c(a),-s(a),0],[s(a),c(a),0],[0,0,1]])
P=json.load(open(D+'pose.json'))[name]
def mat(o): y,x,z=o; return rz(r(z))@rx(r(x))@ry(r(y))
A1=mat(P['a1']);T1=np.array(P['t1']);A2=mat(P.get('a2',[0,0,0]));T2=np.array(P.get('t2',[0,0,0]));LID=r(P.get('lid',110));CAM=P['cam'];FOV=P['fov']
def proj(w): u=w[:2]/(CAM-w[2])/FOV; return [float(u[0]*H+W/2),float(H/2-u[1]*H)]
if P['sc']==2: L=[[x,y,.04] for x,y in [(-.331,.711),(.331,.711),(.331,-.711),(-.331,-.711)]]
else:
    L=[]
    for x,y in [(-1.472,2.015),(1.472,2.015),(1.472,.175),(-1.472,.175)]:
        z=.022 # out of the screen; invert toLid
        L.append([x, y*s(LID)-z*c(LID)+.045, y*c(LID)+z*s(LID)-1.03])
Q=[proj(A1@np.array(l)+T1) for l in L]; json.dump([[a/W,b/H] for a,b in Q],open(D+name+'.quad.json','w'))
f=open(D+'pt.glsl').read()
u=dict(A1=A1.T.flatten().tolist(),A2=A2.T.flatten().tolist(),T1=T1.tolist(),T2=T2.tolist(),LID=float(LID),CAM=CAM,FOV=FOV,SC=P['sc'],EXP=P.get('exp',1))
js='''async (page)=>{const W=%d,H=%d,N=%d,U=%s,F=%s;const t0=Date.now();
const c=await page.context().browser().newContext({viewport:{width:W,height:H}});const p=await c.newPage();await p.goto('about:blank');
await p.evaluate(({F,W,H,U})=>{document.body.style.cssText='margin:0;background:transparent';const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('webgl2',{antialias:false});if(!g.getExtension('EXT_color_buffer_float'))throw new Error('float');
const mk=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(x));return x};const P=g.createProgram();g.attachShader(P,mk(g.VERTEX_SHADER,'#version 300 es\\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'));g.attachShader(P,mk(g.FRAGMENT_SHADER,F));g.linkProgram(P);if(!g.getProgramParameter(P,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(P));g.useProgram(P);g.bindVertexArray(g.createVertexArray());
const tx=g.createTexture();g.bindTexture(g.TEXTURE_2D,tx);g.texStorage2D(g.TEXTURE_2D,1,g.RGBA32F,W,H);const fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tx,0);if(!g.getExtension('EXT_float_blend'))throw new Error('blend');g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);
const l=n=>g.getUniformLocation(P,n);g.uniform2f(l('R'),W,H);for(const k of ['A1','A2'])g.uniformMatrix3fv(l(k),false,U[k]);for(const k of ['T1','T2'])g.uniform3fv(l(k),U[k]);for(const k of ['LID','CAM','FOV'])g.uniform1f(l(k),U[k]);g.uniform1i(l('SC'),U.SC);g.viewport(0,0,W,H);g.enable(g.SCISSOR_TEST);window.G={g,l}},{F,W,H,U});
for(const M of [0,1]){const n=M?64:N;await p.evaluate(({M,W,H})=>{const {g,l}=G;g.uniform1i(l('M'),M);g.scissor(0,0,W,H);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT)},{M,W,H});
for(let k=0;k<n;k+=4)await p.evaluate(({k,W,H})=>{const {g,l}=G,T=400;for(let f=k;f<k+4;f++){g.uniform1i(l('FR'),f);for(let y=0;y<H;y+=T)for(let x=0;x<W;x+=T){g.scissor(x,y,T,T);g.drawArrays(g.TRIANGLES,0,3);}g.finish()}},{k,W,H});
await p.evaluate(({W,H,n,M,E})=>{const {g}=G;const a=new Float32Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.FLOAT,a);const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),d=x.createImageData(W,H);
const tm=v=>{v*=E;v=(v*(2.51*v+.03))/(v*(2.43*v+.59)+.14);return Math.pow(Math.min(1,Math.max(0,v)),1/2.2)*255};
for(let y=0;y<H;y++)for(let i=0;i<W;i++){const s=((H-1-y)*W+i)*4,o=(y*W+i)*4,al=a[s+3];d.data[o+3]=al/n*255;for(let k=0;k<3;k++)d.data[o+k]=al?(M?a[s+k]/al*255:tm(a[s+k]/al)):0}x.putImageData(d,0,0);document.body.innerHTML='';c.style.display='block';document.body.append(c)},{W,H,n,M,E:U.EXP});
await p.screenshot({path:'%s'+M+'.png',omitBackground:true});}
await c.close();return Date.now()-t0}'''%(W,H,N,json.dumps(u),json.dumps(f),D+name+'_')
open('.playwright-mcp/'+name+'.js','w').write(js); print([[round(a),round(b)] for a,b in Q])
