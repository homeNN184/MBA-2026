import sys, docx
from pptx import Presentation
from pptx.util import Inches
d=sys.argv[1]
p=Presentation(); p.slide_width=Inches(13.333); p.slide_height=Inches(7.5)
s=p.slides.add_slide(p.slide_layouts[6])
s.shapes.add_picture(d+"Slayd6_mehanizm_integracii.png",0,0,width=p.slide_width,height=p.slide_height)
ps=[x.text for x in docx.Document(sys.argv[2]).paragraphs]
i=next(k for k,t in enumerate(ps) if t.startswith("Слайд 6."))
s.notes_slide.notes_text_frame.text="\n".join(t for t in ps[i+1:i+3])
p.save(d+"Slayd6_Mehanizm_integracii.pptx")
