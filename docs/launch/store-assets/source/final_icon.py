from PIL import Image, ImageDraw
INK=(107,85,69,255); FOREST=(78,95,83,255)
bird=Image.open('b-thick.png')
def tile(S, crop, border_frac=0.035, r_frac=0.23):
    big=1024
    t=Image.new('RGBA',(big,big),FOREST)
    t.alpha_composite(bird.crop(crop).resize((big,big),Image.LANCZOS))
    R=int(big*r_frac); m=Image.new('L',(big,big),0); ImageDraw.Draw(m).rounded_rectangle([0,0,big-1,big-1],R,fill=255)
    out=Image.new('RGBA',(big,big),(0,0,0,0)); out.paste(t,(0,0),m)
    ImageDraw.Draw(out).rounded_rectangle([0,0,big-1,big-1],R,outline=INK,width=int(big*border_frac))
    return out.resize((S,S),Image.LANCZOS)
c=452
bust=(c-200,262,c+200,662)      # head + shoulders, a little headroom
face=(c-165,282,c+165,612)      # tighter, for tiny sizes
master=tile(1024,bust); master.save('plover-icon-1024.png')
def padded(S,inner,crop,bf):
    o=Image.new('RGBA',(S,S),(0,0,0,0)); o.alpha_composite(tile(inner,crop,bf),((S-inner)//2,(S-inner)//2)); return o
icons={128:padded(128,96,bust,0.045), 48:padded(48,44,bust,0.06), 32:tile(32,bust,0.06), 16:tile(16,bust,0.07)}
for s,im in icons.items(): im.save(f'icon-{s}.png')
# store icon is the 128
prev=Image.new('RGBA',(700,300),(241,243,244,255))
x=20
for s in [128,48,32,16]:
    big=icons[s]; prev.alpha_composite(big,(x,20)); prev.alpha_composite(big.resize((s*2,s*2),Image.NEAREST),(x,170) if s<=48 else (x,20)) if False else None; x+=s+30
d=Image.new('RGBA',(700,160),(53,54,58,255)); x=20
for s in [128,48,32,16]: d.alpha_composite(icons[s],(x,16)); x+=s+30
prev.alpha_composite(d,(0,150))
# 4x zoom of 16 and 32
z=Image.new('RGBA',(300,140),(241,243,244,255)); z.alpha_composite(icons[16].resize((64,64),Image.NEAREST),(10,10)); z.alpha_composite(icons[32].resize((128,128),Image.NEAREST),(90,6))
prev.alpha_composite(z,(400,0))
prev.save('icon-preview.png')
