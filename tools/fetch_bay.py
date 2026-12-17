# surveyed heights and depths of Moreton Bay, Queensland Government spatial imagery service, on our own map grid (step 50 m)
import io, math, urllib.request, urllib.parse, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
X0,X1,Z0,Z1,S=0,60000,-58000,38000,50
R=6378137.0
mx=lambda x:math.radians(153.027+x/98782.386)*R
mz=lambda z:math.log(math.tan(math.pi/4+math.radians(-27.455-z/110750)/2))*R
out=[]
B='https://spatial-img.information.qld.gov.au/arcgis/rest/services/Elevation/QldDem/ImageServer/exportImage?'
def tile(x0,z0,x1,z1,n):
    q=dict(bbox=f'{mx(x0)},{mz(z1)},{mx(x1)},{mz(z0)}',bboxSR=3857,imageSR=3857,size=f'{n},{n}',f='image',format='tiff',pixelType='F32',interpolation='RSP_BilinearInterpolation')
    for i in range(4):
        try: return np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(B+urllib.parse.urlencode(q),headers={'User-Agent':'map-builder/1.0'}),timeout=200).read()))).astype(np.float32)
        except Exception as e: er=e
    raise er
T=12000; n=T//S
W=(X1-X0)//S; H=(Z1-Z0)//S; D=np.zeros((H,W),np.float32)
for z in range(Z0,Z1,T):
    for x in range(X0,X1,T):
        D[(z-Z0)//S:(z-Z0)//S+n,(x-X0)//S:(x-X0)//S+n]=tile(x,z,x+T,z+T,n)[:n,:n]
np.save('tools/dev/bay/dem.npy',D); print(D.shape,D.min(),D.max(),[(p,round(float(np.percentile(D,p)),1)) for p in (1,5,20,50,80)])
for nm,x,z in [('South Passage',40300,-8500),('Rous Channel',34500,-5500),('mid bay',22000,-18000),('NW Channel',10000,-52000),('Pearl Channel',24000,-40000),('Brisbane bar',17000,-13500),('Coral Sea',55000,-30000),('Waterloo Bay',17500,-2300),('Canaipa',36000,20000)]:
    i,j=(z-Z0)//S,(x-X0)//S; w=D[max(0,i-20):i+21,max(0,j-20):j+21]; print(nm,round(float(D[i,j]),1),'deepest in 1 km',round(float(w.min()),1))
v=np.clip(D,-40,10); im=np.zeros(D.shape+(3,),np.uint8); w=v<0
im[...,0]=np.where(w,np.clip(230+v*25,0,255),120); im[...,1]=np.where(w,np.clip(245+v*9,0,255),150); im[...,2]=np.where(w,np.clip(255+v*3,80,255),90); im[(D==0)]=(255,0,255)
Image.fromarray(im).resize((750,1200)).save('tools/dev/bay/dem.png')
