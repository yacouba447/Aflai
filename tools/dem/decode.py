import struct, zlib, sys, math

def read_png(path):
    d = open(path, 'rb').read()
    assert d[:8] == b'\x89PNG\r\n\x1a\n', 'not png'
    pos = 8
    w = h = None; idat = b''; bitdepth = colortype = None
    while pos < len(d):
        ln = struct.unpack('>I', d[pos:pos+4])[0]
        typ = d[pos+4:pos+8]
        chunk = d[pos+8:pos+8+ln]
        if typ == b'IHDR':
            w, h, bitdepth, colortype = struct.unpack('>IIBB', chunk[:10])
        elif typ == b'IDAT':
            idat += chunk
        elif typ == b'IEND':
            break
        pos += 12 + ln
    raw = zlib.decompress(idat)
    bpp = {0:1, 2:3, 6:4}[colortype]
    stride = w * bpp
    out = bytearray(w * h * bpp)
    prev = bytearray(stride)
    p = 0
    for row in range(h):
        f = raw[p]; p += 1
        line = bytearray(raw[p:p+stride]); p += stride
        if f == 1:
            for i in range(bpp, stride): line[i] = (line[i] + line[i-bpp]) & 255
        elif f == 2:
            for i in range(stride): line[i] = (line[i] + prev[i]) & 255
        elif f == 3:
            for i in range(stride):
                a = line[i-bpp] if i >= bpp else 0
                line[i] = (line[i] + ((a + prev[i]) >> 1)) & 255
        elif f == 4:
            for i in range(stride):
                a = line[i-bpp] if i >= bpp else 0
                b = prev[i]
                c = prev[i-bpp] if i >= bpp else 0
                pa = abs(b - c); pb = abs(a - c); pc = abs(a + b - 2*c)
                pr = pa if pa <= pb and pa <= pc else (pb if pb <= pc else pc)
                pred = (a + b - c) if pr == pa else (b if pr == pb else c)
                line[i] = (line[i] + pred) & 255
        out[row*stride:(row+1)*stride] = line
        prev = line
    return w, h, colortype, out

def sample(img, w, h, bpp, x, y):
    x = max(0, min(w-1, x)); y = max(0, min(h-1, y))
    i = (y*w + x) * bpp
    return img[i], img[i+1], img[i+2]

def elev(img, w, h, bpp, x, y):
    r, g, b = sample(img, w, h, bpp, x, y)
    return (r*256 + g + b/256) - 32768

if __name__ == '__main__':
    # exemple : profil d'un site à partir des tuiles terrarium du dossier
    tiles = {}
    import os
    for fn in sorted(os.listdir('.')):
        if fn.startswith('t14_'):
            parts = fn.replace('.png','').split('_')
            tiles[(int(parts[1]), int(parts[2]))] = fn
    # sampler la zone 15.50-15.74 N, -1.58..-1.32 E
    print('profil du mont :')
    for lat in [15.74, 15.68, 15.65, 15.62, 15.60, 15.58, 15.54]:
        row = []
        for lon in [-1.58, -1.52, -1.45, -1.38, -1.32]:
            zf = 14.0
            n = 2**14
            fx = (lon + 180) / 360 * n
            fy = (1 - math.log(math.tan(math.radians(lat)) + 1/math.cos(math.radians(lat))) / math.pi) / 2 * n
            tx, ty = int(fx), int(fy)
            fn = tiles.get((tx, ty))
            if not fn:
                row.append('   ?   ')
                continue
            w, h, ct, img = read_png(fn)
            bpp = {0:1, 2:3, 6:4}[ct]
            e = elev(img, w, h, bpp, int((fx - tx) * 256), int((fy - ty) * 256))
            row.append(f'{e:7.1f}')
        print(lat, row)
