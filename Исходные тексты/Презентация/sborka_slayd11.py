# Слайд 11 «Итоги работы», вариант 4 (матрица с ромбом / вертикальный список). Редактируемые фигуры PowerPoint.
import sys, docx
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
OUT=sys.argv[1]; DOC=sys.argv[2]
C=lambda h: RGBColor.from_string(h.lstrip("#"))
BL,G,NAVY,ACC,AMB="#1F6FB8","#23A36B","#0B2F5B","#7B3FA0","#D98A1C"
FONT="Inter"; U=13.333/100
p=Presentation(); p.slide_width=Inches(13.333); p.slide_height=Inches(7.5)
s=p.slides.add_slide(p.slide_layouts[6])
def xy(x,y,w,h): return Inches(x*U),Inches((56.25-y-h)*U),Inches(w*U),Inches(h*U)
def shape(kind,x,y,w,h,fill=None,line=None,lw=2.4,rad=None,rot=0):
    sh=s.shapes.add_shape(kind,*xy(x,y,w,h))
    if fill: sh.fill.solid(); sh.fill.fore_color.rgb=C(fill)
    else: sh.fill.background()
    if line: sh.line.color.rgb=C(line); sh.line.width=Pt(lw)
    else: sh.line.fill.background()
    if rad is not None: sh.adjustments[0]=rad/min(w,h)
    sh.rotation=rot
    st=sh._element.find('{http://schemas.openxmlformats.org/presentationml/2006/main}style')
    if st is not None: sh._element.remove(st)
    return sh
def text(sh,t,color,size,bold=True,align=PP_ALIGN.CENTER,anchor=MSO_ANCHOR.MIDDLE):
    tf=sh.text_frame; tf.word_wrap=(align!=PP_ALIGN.CENTER); tf.vertical_anchor=anchor
    for m in ("margin_left","margin_right","margin_top","margin_bottom"): setattr(tf,m,Inches(0.05))
    for i,line in enumerate(t.split("\n")):
        para=tf.paragraphs[0] if i==0 else tf.add_paragraph(); para.alignment=align
        r=para.add_run(); r.text=line; f=r.font; f.name=FONT; f.size=Pt(size); f.bold=bold; f.color.rgb=C(color)
    return sh
def tbox(x,y,w,h,t,color,size,align=PP_ALIGN.CENTER):
    tb=s.shapes.add_textbox(*xy(x,y,w,h)); return text(tb,t,color,size,align=align)
tbox(3,49.5,50,5,"Итоги работы",NAVY,22,PP_ALIGN.LEFT)
tbox(3,45.6,50,4,"Интеграция выполнима",G,14,PP_ALIGN.LEFT)
text(shape(MSO_SHAPE.ROUNDED_RECTANGLE,70,48.3,27,6.6,AMB,rad=1.2),"Цель достигнута,\nзадачи выполнены","FFFFFF",13.5)
shape(MSO_SHAPE.ROUNDED_RECTANGLE,2,2,61,40,"#EEF2F6",rad=1.5)
shape(MSO_SHAPE.ROUNDED_RECTANGLE,66,2,32,40,"#FDF3E6",rad=1.5)
tbox(70,36.6,24,4,"Применение",AMB,15)
cx,cy,sz,g=32.5,20.5,13.0,1.0
E=[("Контрольные\nточки",G,-1,1),("Расчет\nсценариев",BL,1,1),("Уровень\nвхода",ACC,-1,-1),("Порядок\nрешения",NAVY,1,-1)]
for t,c,sx,sy in E:
    x=cx+(0 if sx>0 else -sz)+sx*g/2; y=cy+(0 if sy>0 else -sz)+sy*g/2
    sq=shape(MSO_SHAPE.ROUNDED_RECTANGLE,x,y,sz,sz,c,rad=1.2)
    # подпись в наружном углу квадрата, не заходит под ромб
    tw,th=8.6,5.0
    tx=x+(0.6 if sx<0 else sz-tw-0.6); ty=y+(sz-th-0.8 if sy>0 else 0.8)
    tbox(tx,ty,tw,th,t,"FFFFFF",11)
shape(MSO_SHAPE.DIAMOND,cx-7.6,cy-7.6,15.2,15.2,"FFFFFF")
text(shape(MSO_SHAPE.DIAMOND,cx-6.6,cy-6.6,13.2,13.2,NAVY),"Модель\nуправления","FFFFFF",11)
text(shape(MSO_SHAPE.ROUNDED_RECTANGLE,70,22,24,11,"FFFFFF",G,2.4,rad=1.0),"Программный\nпродукт",G,14)
shape(MSO_SHAPE.ISOSCELES_TRIANGLE,79,17.6,6,3.8,AMB,rot=180)
text(shape(MSO_SHAPE.ROUNDED_RECTANGLE,70,6,24,11,AMB,rad=1.0),"Пилотный\nпроект","FFFFFF",14)
# заметки докладчика: текст слайда 11 из итоговой редакции доклада
pars=[q.text for q in docx.Document(DOC).paragraphs if q.text.strip()]
i=next(k for k,t in enumerate(pars) if t.startswith("Слайд 11"))
s.notes_slide.notes_text_frame.text="\n".join(pars[i+1:])
p.save(OUT)
