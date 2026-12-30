# App-Store-Bilder (1320 x 2868) aus den echten iPhone-Bildern des Testlaufs. Aufruf: python3 store/bilder.py <Ordner mit Bildern>
import sys,os
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import fontTools.ttLib as t
d=sys.argv[1];W,H=1320,2868;out='store/bilder';os.makedirs(out,exist_ok=True)
def schrift(n,g):
    p='/tmp/'+n+'.ttf'
    if not os.path.exists(p):x=t.TTFont(f'www/fonts/{n}.woff2');x.flavor=None;x.save(p)
    return ImageFont.truetype(p,g)
T=[('1_start','Dein Friseur\nin Augsburg','Termin, Spiel und Salon in einer App'),('3_kalender','Freie Termine\nauf einen Blick','Tag und Uhrzeit antippen'),('3b_formular','Schnell\ngebucht','Auf Wunsch mit Erinnerung'),('1b_warteliste','Nichts frei?\nWarteliste','E-Mail, sobald ein Termin frei wird'),('5_spiel','Bau deinen\neigenen Salon','Kostenloses Spiel, auch ohne Internet'),('4_salon','Alles über\nden Salon','Route, Öffnungszeiten und Kontakt')]
for i,(n,a,b) in enumerate(T,1):
    g=Image.new('RGB',(W,H),(9,7,5));gl=g.copy();ImageDraw.Draw(gl).ellipse((-200,-500,W+200,1000),fill=(96,68,20));g=Image.blend(g,gl.filter(ImageFilter.GaussianBlur(260)),.85);z=ImageDraw.Draw(g)
    z.multiline_text((W//2,130),a,font=schrift('cinzel-latin-700-normal',118),fill=(255,220,138),anchor='ma',align='center',spacing=14)
    z.text((W//2,452),b,font=schrift('inter-latin-500-normal',52),fill=(240,234,222),anchor='ma')
    s=Image.open(f'{d}/{n}.png').convert('RGB');w=1040;h=round(s.height*w/s.width);s=s.resize((w,h),Image.LANCZOS);m=Image.new('L',(w*2,h*2),0);ImageDraw.Draw(m).rounded_rectangle((0,0,w*2-1,h*2-1),230,fill=255);m=m.resize((w,h),Image.LANCZOS)
    x,y=(W-w)//2,600;z.rounded_rectangle((x-16,y-16,x+w+16,y+h+16),130,fill=(38,34,28),outline=(226,184,102),width=5);g.paste(s,(x,y),m);g.save(f'{out}/{i}_{n}.png',optimize=True)
