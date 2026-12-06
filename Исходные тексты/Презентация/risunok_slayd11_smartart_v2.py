import sys, os, numpy as np, matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Polygon, Circle, Wedge, Rectangle
plt.rcParams["font.family"]="Inter"
BL="#1F6FB8"; G="#23A36B"; NAVY="#0B2F5B"; ACC="#7B3FA0"; AMB="#D98A1C"; GREY="#8A97A8"; LG="#EEF2F6"
OUT=sys.argv[1]
E=[("Контрольные\nточки",G),("Расчет\nсценариев",BL),("Уровень\nвхода",ACC),("Порядок\nрешения",NAVY)]
P="Программный\nпродукт"; Q="Пилотный\nпроект"; GOAL="Цель достигнута,\nзадачи выполнены"; MOD="Модель\nуправления"
def new():
    fig,ax=plt.subplots(figsize=(13.33,7.5),dpi=100); ax.set_xlim(0,100); ax.set_ylim(0,56.25); ax.set_aspect("equal"); ax.axis("off")
    fig.subplots_adjust(0,0,1,1)
    ax.text(3,52,"Итоги работы",fontsize=22,color=NAVY,weight="bold",va="center")
    ax.text(3,47.6,"Интеграция выполнима",fontsize=14,color=G,weight="bold",va="center")
    ax.add_patch(FancyBboxPatch((70,48.3),27,6.6,boxstyle="round,pad=0,rounding_size=1.2",fc=AMB,ec=AMB)); T(ax,83.5,51.6,GOAL,fs=13.5)
    # two blocks
    ax.add_patch(FancyBboxPatch((2,2),61,40,boxstyle="round,pad=0,rounding_size=1.5",fc=LG,ec="none",zorder=0))
    ax.add_patch(FancyBboxPatch((66,2),32,40,boxstyle="round,pad=0,rounding_size=1.5",fc="#FDF3E6",ec="none",zorder=0))
    ax.text(82,38.6,"Применение",fontsize=15,color=AMB,weight="bold",ha="center",va="center")
    return fig,ax
def T(ax,x,y,t,c="white",fs=12,rot=0): ax.text(x,y,t,fontsize=fs,color=c,ha="center",va="center",weight="bold",linespacing=1.1,zorder=8,rotation=rot)
def arr(ax,x0,y0,x1,y1,c=GREY,lw=2.4): ax.annotate("",xy=(x1,y1),xytext=(x0,y0),arrowprops=dict(arrowstyle="-|>",color=c,lw=lw,shrinkA=0,shrinkB=0),zorder=1)
def link(ax): arr(ax,58.6,20,69.4,20,AMB,2.6) if False else None
def save(fig,n,name):
    fig.savefig(os.path.join(OUT,f"S{n}_{name}.png"),dpi=150); plt.close(fig)
cx,cy=32.5,20.5
# ---- application variants ----
def app_chevrons(ax):
    for i,(t,c,fill) in enumerate(((P,G,False),(Q,AMB,True))):
        y=24-i*15; x=69
        pts=[(x,y),(x+22,y),(x+26,y+5.5),(x+22,y+11),(x,y+11),(x+4,y+5.5)]
        ax.add_patch(Polygon(pts,fc=c if fill else "white",ec=c,lw=2.4,joinstyle="round",zorder=3)); T(ax,x+13,y+5.5,t,"white" if fill else c,13)
def app_uparrow(ax):
    ax.add_patch(Polygon([(69,6),(89,23.4),(87.4,25.2),(94.5,28),(92.4,20.6),(90.8,22.2),(70.6,4.4)],fc=AMB,ec=AMB,alpha=0.25,zorder=1))
    for (x,y,t,c) in ((74,10.5,P,G),(86,22,Q,AMB)):
        ax.add_patch(Circle((x,y),1.4,fc=c,ec="white",lw=2,zorder=4)); T(ax,x-1.0 if c==G else x-1.5,y+4.6,t,c,13)
def app_steps(ax):
    for i,(t,c,fill) in enumerate(((P,G,False),(Q,AMB,True))):
        x=68+i*14.5; h=14+i*10
        ax.add_patch(FancyBboxPatch((x,4),13.5,h,boxstyle="round,pad=0,rounding_size=0.8",fc=c if fill else "white",ec=c,lw=2.4,zorder=3))
        T(ax,x+6.75,4+h-4,t,"white" if fill else c,12)
    arr(ax,74.75,19.5,80.5,27.5,AMB,2)
def app_vlist(ax):
    for i,(t,c,fill) in enumerate(((P,G,False),(Q,AMB,True))):
        y=22-i*16
        ax.add_patch(FancyBboxPatch((70,y),24,11,boxstyle="round,pad=0,rounding_size=1.0",fc=c if fill else "white",ec=c,lw=2.4,zorder=3))
        T(ax,82,y+5.5,t,"white" if fill else c,13)
    ax.add_patch(Polygon([(79,21.4),(85,21.4),(82,17.6)],fc=AMB,ec=AMB,zorder=3))
def app_bigarrow(ax):
    ax.add_patch(Polygon([(68,8),(88,8),(88,4),(97,17),(88,30),(88,26),(68,26)],fc=AMB,ec=AMB,alpha=0.22,zorder=1))
    ax.add_patch(FancyBboxPatch((70,18.2),17,6.4,boxstyle="round,pad=0,rounding_size=0.8",fc="white",ec=G,lw=2.2,zorder=3)); T(ax,78.5,21.4,P,G,11.5)
    ax.add_patch(FancyBboxPatch((70,9.4),17,6.4,boxstyle="round,pad=0,rounding_size=0.8",fc=AMB,ec=AMB,lw=2.2,zorder=3)); T(ax,78.5,12.6,Q,"white",11.5)
def app_cycle(ax):
    x,y,r=82,18,9
    for i,(t,c,fill) in enumerate(((P,G,False),(Q,AMB,True))):
        yy=y+(6.4 if i==0 else -6.4)
        ax.add_patch(Circle((82 + (-5.6 if i==0 else 5.6),yy),5.8,fc=c if fill else "white",ec=c,lw=2.4,zorder=3+i))
        T(ax,82 + (-5.6 if i==0 else 5.6),yy,t,"white" if fill else c,11.5)
# ---- model variants ----
def m_cyclematrix(ax):
    R=15.5; pos=[(-1,1),(1,1),(-1,-1),(1,-1)]
    for (t,c),(sx,sy) in zip(E,pos):
        x0=cx+sx*0.5; y0=cy+sy*0.5
        th0={(-1,1):90,(1,1):0,(-1,-1):180,(1,-1):270}[(sx,sy)]
        ax.add_patch(Wedge((x0,y0),R,th0,th0+90,fc=c,ec="white",lw=0,zorder=2))
        T(ax,x0+sx*R*0.48,y0+sy*R*0.48,t,"white",12.5)
    ax.add_patch(Circle((cx,cy),6.8,fc="white",ec="white",zorder=4)); ax.add_patch(Circle((cx,cy),6.0,fc=NAVY,ec=NAVY,zorder=5)); T(ax,cx,cy,MOD,"white",13)
def m_donut(ax):
    R=17; for_=[(E[0],135),(E[1],45),(E[3],-45),(E[2],-135)]
    for (t,c),mid in for_:
        ax.add_patch(Wedge((cx,cy),R,mid-44,mid+44,width=8.2,fc=c,ec="white",zorder=2))
        rr=R-4.1; T(ax,cx+rr*np.cos(np.radians(mid)),cy+rr*np.sin(np.radians(mid)),t,"white",11.5)
    ax.add_patch(Circle((cx,cy),7.6,fc=NAVY,ec=NAVY,zorder=3)); T(ax,cx,cy,MOD,"white",13.5)
def m_venn(ax):
    d=8.3; r=9.0
    for (t,c),(sx,sy) in zip(E,((-1,1),(1,1),(-1,-1),(1,-1))):
        x=cx+sx*d; y=cy+sy*d*0.92
        ax.add_patch(Circle((x,y),r,fc=c,ec="white",lw=2,alpha=0.82,zorder=2)); T(ax,x+sx*3.2,y+sy*3.2,t,"white",11.5)
    ax.add_patch(Circle((cx,cy),5.6,fc=NAVY,ec="white",lw=2.5,zorder=4)); T(ax,cx,cy,MOD,"white",11.5)
def m_matrix(ax):
    s=13.0; g=1.0
    for (t,c),(sx,sy) in zip(E,((-1,1),(1,1),(-1,-1),(1,-1))):
        x=cx+(0 if sx>0 else -s)+sx*g/2; y=cy+(0 if sy>0 else -s)+sy*g/2
        ax.add_patch(FancyBboxPatch((x,y),s,s,boxstyle="round,pad=0,rounding_size=1.2",fc=c,ec="none",zorder=2))
        T(ax,x+s/2+sx*2.1,y+s/2+sy*2.9,t,"white",10)
    k=7.6; ax.add_patch(Polygon([(cx,cy+k),(cx+k,cy),(cx,cy-k),(cx-k,cy)],fc="white",ec="white",zorder=3))
    k=6.6; ax.add_patch(Polygon([(cx,cy+k),(cx+k,cy),(cx,cy-k),(cx-k,cy)],fc=NAVY,ec=NAVY,zorder=4)); T(ax,cx,cy,MOD,"white",11)
def m_radial(ax):
    ax.add_patch(Circle((cx,cy),6.4,fc=NAVY,ec=NAVY,zorder=3)); T(ax,cx,cy,MOD,"white",12.5)
    for (t,c),a in zip(E,(90,0,180,270)):
        x=cx+15.5*np.cos(np.radians(a))*1.35; y=cy+15.5*np.sin(np.radians(a))*0.72 if a in (90,270) else cy
        if a==0: x=cx+19.5
        if a==180: x=cx-19.5
        if a in (90,270): x=cx; y=cy+(12.8 if a==90 else -12.8)
        rr=4.6 if a in (90,270) else 5.2
        ax.add_patch(Circle((x,y),rr,fc=c,ec="white",lw=2,zorder=3)); T(ax,x,y,t,"white",9.5)
        v=np.array([x-cx,y-cy]); u=v/np.linalg.norm(v); p0=np.array([cx,cy])+u*7.4; p1=np.array([x,y])-u*(rr+1.0)
        ax.plot([p0[0],p1[0]],[p0[1],p1[1]],color=GREY,lw=2.4,zorder=2)
def m_pyramid(ax):
    base=50; top_y=38.5; bot=3.6; H=top_y-bot; n=5
    items=[(MOD,NAVY)]+[(t.replace("\n"," "),c) for t,c in E]
    for i,(t,c) in enumerate(items):
        fr=[0,0.30,0.475,0.65,0.825,1.0]
        y0=top_y-H*fr[i+1]+0.3; y1=top_y-H*fr[i]-0.3
        hw=lambda y: base/2*(top_y-y)/H
        pts=[(cx-hw(y0),y0),(cx+hw(y0),y0),(cx+hw(y1),y1),(cx-hw(y1),y1)] if i else [(cx-hw(y0),y0),(cx+hw(y0),y0),(cx,top_y)]
        ax.add_patch(Polygon(pts,fc=c,ec="white",lw=0,zorder=2))
        T(ax,cx,(y0+y1)/2-(2.4 if i==0 else 0),t,"white",10 if i==0 else 12.5)
V=[(m_cyclematrix,app_chevrons,"ciklicheskaya_matrica"),(m_donut,app_uparrow,"segmentnoe_koltso"),
   (m_venn,app_steps,"diagramma_venna"),(m_matrix,app_vlist,"matrica_s_romb"),
   (m_radial,app_bigarrow,"radialnaya"),(m_pyramid,app_cycle,"piramida")]
for n,(m,a,name) in enumerate(V,1):
    fig,ax=new(); m(ax); a(ax); save(fig,n,name)
