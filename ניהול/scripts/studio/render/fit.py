import os,json,numpy as np
from scipy.optimize import least_squares
D=os.path.dirname(os.path.abspath(__file__))+'/'
c,s,r=np.cos,np.sin,np.radians
rx=lambda a:np.array([[1,0,0],[0,c(a),-s(a)],[0,s(a),c(a)]]); ry=lambda a:np.array([[c(a),0,s(a)],[0,1,0],[-s(a),0,c(a)]]); rz=lambda a:np.array([[c(a),-s(a),0],[s(a),c(a),0],[0,0,1]])
P=json.load(open(D+'pose.json'))
def pts(lid):
    L=r(lid); o=[]
    for x,y in [(-1.472,2.015),(1.472,2.015),(1.472,.175),(-1.472,.175)]: o.append([x,y*s(L)-.022*c(L)+.045,y*c(L)+.022*s(L)-1.03])
    return o
def fit(n,quad,extra,x0,fov):
    cam=P[n]['cam']
    def proj(v):
        A=rz(r(v[2]))@rx(r(v[1]))@ry(r(v[0])); T=np.array([v[3],v[4],v[5]]); q=np.array(pts(v[6])+[e[0] for e in extra])@A.T+T
        return np.stack([q[:,0]/(cam-q[:,2])/fov/.8+.5,.5-q[:,1]/(cam-q[:,2])/fov],1)
    tgt=np.array(quad+[e[1] for e in extra]); w=np.array([1,1,1,1]+[e[2] for e in extra])[:,None]
    R=least_squares(lambda v:np.concatenate([((proj(v)-tgt)*w*[.8,1]).ravel(),[(v[6]-108)*.0006]]),x0); v=R.x
    print(n,np.round(v,2),R.cost,np.round(proj(v),2).tolist())
    P[n].update(a1=[float(a) for a in v[:3]],t1=[float(a) for a in v[3:6]],lid=float(v[6]),fov=fov)
fit('lap',[[.107,.219],[.778,.181],[.764,.606],[.1,.618]],[([1.5,0,1.04],[.5,.755],.7)],[-36,11,0,0,0,0,105],.40)
fit('tilt',[[.366,.066],[.98,.348],[.726,.675],[.107,.399]],[([1.45,0,1.04],[.778,.951],.8),([-1.45,0,1.04],[.13,.69],.8)],[-14,35,-30,0,0,0,108],.44)
P['lap'].update(a2=[152,8,0],t2=[1.05,-1.35,-3.2])
json.dump(P,open(D+'pose.json','w'))
