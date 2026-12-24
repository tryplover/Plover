"""Enlarge one frame of the Sandy animation with smooth outlines: frame.py <webp> <frame> <out.png>"""
import sys
from PIL import Image, ImageFilter, ImageChops

SCALE = 6
source, frame, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
image = Image.open(source)
image.seek(frame)
image = image.convert("RGBA").convert("RGBa")
image = image.resize((image.width * SCALE, image.height * SCALE), Image.BICUBIC)
image = image.filter(ImageFilter.GaussianBlur(SCALE * 0.75))


def sharpen(channel):
    """Push each pixel towards its darkest or lightest neighbour, so edges get crisp without halos."""
    low = channel.filter(ImageFilter.MinFilter(7))
    high = channel.filter(ImageFilter.MaxFilter(7))
    soft = channel.filter(ImageFilter.GaussianBlur(SCALE))
    pushed = ImageChops.add(channel, ImageChops.subtract(channel, soft))
    pushed = ImageChops.subtract(pushed, ImageChops.subtract(soft, channel))
    return ImageChops.lighter(low, ImageChops.darker(high, pushed))


for _ in range(3):
    image = Image.merge("RGBa", [sharpen(c) for c in image.split()])
r, g, b, a = image.split()
image = Image.merge("RGBa", [ImageChops.darker(c, a) for c in (r, g, b)] + [a])
image.convert("RGBA").save(out)
