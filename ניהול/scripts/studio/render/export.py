import os,json,base64,io,numpy as np,os
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__))+'/'
SITE='../אתר/public/media/device/'; os.makedirs(SITE,exist_ok=True)
N=[('studio-laptop','lap','סטודיו · מחשב','laptop','studio'),('studio-tilt','tilt','סטודיו · מחשב באלכסון','laptop','blinds'),('studio-hand','hand','סטודיו · יד','phone','flat')]
L=[];q={}
def b64(im,**k): b=io.BytesIO(); im.save(b,'WEBP',**k); return base64.b64encode(b.getvalue()).decode()
for id,n,name,kind,plate in N:
    b=Image.open(D+n+'_0.png').convert('RGBA'); m=Image.open(D+n+'_1.png').convert('L'); Q=json.load(open(D+n+'.quad.json'))
    g=Image.merge('RGB',[m]*3)
    L.append(dict(id=id,name=name,width=800,height=1000,plate=plate,screens=[dict(id=kind,kind=kind,quad=[[round(x*800,2),round(y*1000,2)] for x,y in Q])],base=b64(b,quality=90,method=6),mattes=[b64(g,quality=92,method=6)]))
    a=np.array(b).astype(float); a[...,3]*=1-np.array(m)/255.; f=Image.fromarray(a.round().astype('uint8')).resize((1000,1250),Image.LANCZOS)
    f.save(SITE+n+'.webp',quality=84,method=6); f.resize((640,800),Image.LANCZOS).save(SITE+n+'-sm.webp',quality=82,method=6)
    q[n]=[[round(x*1000,1),round(y*1250,1)] for x,y in Q]
t='''// GENERATED from RIMOV's own 3D renders (scripts/studio/render): transparent background. Do not edit by hand.
import type { RawTemplate } from './templates.generated';
import type { PlateKind } from '../engine/plate';
export const STUDIO_TEMPLATES: (RawTemplate & { plate: PlateKind })[] = '''+json.dumps(L,ensure_ascii=False)+';\n'
open('src/studio/assets/studio.generated.ts','w').write(t); print(len(t),json.dumps(q))
