import sys, os, matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
plt.rcParams["font.family"]="Inter"
import matplotlib.patheffects as pe
from matplotlib.patches import FancyBboxPatch, Circle
BL="#1F6FB8"; G="#23A36B"; ACC="#7B3FA0"; AMB="#D98A1C"; NAVY="#0B2F5B"; TX="#1F2A37"
FB="#EAF2FB"; FG="#E7F6EE"
fig,ax=plt.subplots(figsize=(13.33,7.5),dpi=150); ax.set_xlim(0,100); ax.set_ylim(0,56.25); ax.axis("off"); ax.set_aspect("equal")
def box(x,y,w,h,ec,fc,z=3):
    ax.add_patch(FancyBboxPatch((x,y),w,h,boxstyle="round,pad=0,rounding_size=0.9",fc=fc,ec=ec,lw=1.8,zorder=z))
def arr(x0,y0,x1,y1,c,lw=1.6,z=2):
    ax.annotate("",xy=(x1,y1),xytext=(x0,y0),arrowprops=dict(arrowstyle="-|>,head_length=0.5,head_width=0.25",color=c,lw=lw,shrinkA=0,shrinkB=0),zorder=z)
def path(xs,ys,c,lw=2.6,z=2,halo=False):
    k=dict(color=c,lw=lw,solid_capstyle="butt",solid_joinstyle="miter",zorder=z)
    if halo: k["path_effects"]=[pe.Stroke(linewidth=lw+7,foreground="white"),pe.Normal()]
    ax.plot(xs,ys,**k)
def pill(x,y,t,c):
    w=4.6; h=1.75
    ax.add_patch(FancyBboxPatch((x-w/2,y-h/2),w,h,boxstyle="round,pad=0,rounding_size=0.85",fc="white",ec=c,lw=1.6,zorder=8))
    ax.text(x,y-0.05,t,fontsize=10.5,ha="center",va="center",color=c,weight="bold",zorder=9)
# ---- top row
yt0,ht=41.6,12.6; wt=8.8; gt=1.0
xt=[1.5+i*(wt+gt) for i in range(10)]; ct=[x+wt/2 for x in xt]
top=[("Задание\nна разработку\nпродукта",None),("TRL1","принципы"),("TRL2","концепция"),("TRL3","подтверждение\nконцепции"),
     ("TRL4","компоненты\nв лаборатории"),("TRL5","компоненты\nв соотв. среде"),("TRL6","прототип\nв соотв. среде"),
     ("TRL7","образец\nв экспл. среде"),("TRL8","система\nквалифицир."),("TRL9","подтверждена\nэксплуатацией")]
for i,(h,d) in enumerate(top):
    if d is None:
        box(xt[i],yt0,wt,ht,BL,"white"); ax.text(ct[i],yt0+ht/2,h,fontsize=10.5,ha="center",va="center",color=NAVY,weight="bold",linespacing=1.2,zorder=5)
    else:
        box(xt[i],yt0,wt,ht,BL,FB)
        ax.text(ct[i],yt0+ht-2.9,h,fontsize=14,ha="center",va="center",color=BL,weight="bold",zorder=5)
        ax.text(ct[i],yt0+ht/2-1.4,d,fontsize=9.8,ha="center",va="center",color=TX,linespacing=1.2,zorder=5)
    if i<9: arr(xt[i]+wt+0.08,yt0+ht/2,xt[i+1]-0.08,yt0+ht/2,BL,1.4)
#ax.text(1.5,yt0+ht+1.6,"Инновационный процесс по уровням готовности технологии (TRL)",fontsize=14,color=BL,weight="bold",va="bottom")
# ---- bottom row
yb0,hb=2.0,12.6; wb=9.89; gb=1.0
xb=[1.5+j*(wb+gb) for j in range(9)]; cb=[x+wb/2 for x in xb]
bot=["Замысел\nи технические\nтребования","Задание на\nпроектирование","Проектная\nдокументация,\nэкспертиза","Рабочая\nдокументация",
     "Поставка\nМТР","Строительно-\nмонтажные\nработы","ПНР\nбез нагрузки","ПНР\nпод нагрузкой","Комплексное\nопробование,\nввод"]
for j,t in enumerate(bot):
    box(xb[j],yb0,wb,hb,G,FG); ax.text(cb[j],yb0+hb/2,t,fontsize=10.5,ha="center",va="center",color=TX,linespacing=1.2,zorder=5)
    if j<8: arr(xb[j]+wb+0.08,yb0+hb/2,xb[j+1]-0.08,yb0+hb/2,G,1.4)
#ax.text(1.5,yb0-1.3,"Инвестиционный строительный процесс по стадиям создания объекта строительства",fontsize=14,color=G,weight="bold",va="top")
T=yt0-0.7; B=yb0+hb+0.7; d=1.6
def head(x,y0,y1,c,lw=2.6,z=3): ax.annotate("",xy=(x,y1),xytext=(x,y0),arrowprops=dict(arrowstyle="-|>,head_length=0.7,head_width=0.35",color=c,lw=lw,shrinkA=0,shrinkB=0),zorder=z)
# KT-0 (violet)
x0=ct[0]; path([x0,x0],[B,T-1.2],ACC); head(x0,T-1.3,T,ACC); pill(x0,28.5,"КТ-0",ACC)
# entry KT-1..3 (violet)
ye=33.6; xe=[ct[5]-d,ct[6]-d,ct[7]-d]
for x in xe: path([x,x],[T,ye],ACC); ax.add_patch(Circle((x,ye),0.42,fc=ACC,ec=ACC,zorder=3))
path([xe[-1],cb[2]],[ye,ye],ACC); path([cb[2],cb[2]],[ye,B+1.2],ACC); head(cb[2],B+1.3,B,ACC)
for k,x in enumerate(xe): pill(x,37.4,"КТ-%d"%(k+1),ACC)
# confirmation KT-2..5 (amber)
conf=[(3,ct[6]+d,29.6,"КТ-2",(cb[3]+ct[6])/2),(5,ct[7]+d,25.6,"КТ-3",(cb[5]+ct[7])/2+1),(6,ct[8],21.6,"КТ-4",(cb[6]+ct[8])/2+1)]
for jb,xu,yc,lab,xl in conf:
    path([cb[jb],cb[jb],xu,xu],[B,yc,yc,T-1.2],AMB,2.6,4,halo=(lab=="КТ-2")); head(xu,T-1.3,T,AMB,2.6,5)
    pill(xl,yc,lab,AMB)
xu=94.0; path([xu,xu],[B,T-1.2],AMB,2.6,4); head(xu,T-1.3,T,AMB,2.6,5); pill(xu,28.5,"КТ-5",AMB)
fig.subplots_adjust(0,0,1,1)
OUT=sys.argv[1]; plt.rcParams["svg.fonttype"]="none"
for ext in sys.argv[2:]: fig.savefig(os.path.join(OUT,"Slayd6_mehanizm_integracii."+ext),dpi=200 if ext=="png" else None)
