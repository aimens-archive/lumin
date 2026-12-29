"""Read CC0 JPEGs in PxHere WebDataset shards and report color statistics.
Run python training/stock.py <directory> with four verified tar files from
https://huggingface.co/datasets/nyuuzyou/pxhere. Never extracts paths from tar.
No original pixels, EXIF or GPS are included in the output.
"""
from pathlib import Path
import csv, io, sys, tarfile, gzip, hashlib
import numpy as np
from PIL import Image
from extract import inputs

root = Path(__file__).parent
shards = [309,198,426,412]
def measurements(stream):
    with Image.open(stream) as image:
        if image.mode != 'RGB' or min(image.size) < 300 or max(image.size) > 14000:
            return
        image.draft('RGB', (192,192))
        w,h = image.size
        raw = np.asarray(image)[(np.arange(48)*h//48)[:,None], np.arange(48)*w//48].reshape(-1,3)/255.
    f = inputs(raw[None])[0]
    if f[5] < .055 or f[6] < .023 or f[10]+f[11] > .45: return
    return raw

def measure(key, raw):
    rng = np.random.default_rng(key)
    light = raw @ np.array([.299,.587,.114])
    target = inputs(raw[None])[0]
    # The first row is unchanged. Next rows simulate mild and severe defects.
    n = 10
    def perturb(s):
        return rng.uniform(-s, s, (n,1,1))*np.linspace(.32,1,n)[:,None,None]
    x = raw[None]**np.exp(perturb(.53))
    x = (x-.5)*np.exp(perturb(.39))+.5
    y = x @ np.array([.299,.587,.114])
    x = y[:,:,None]+(x-y[:,:,None])*np.exp(perturb(.59))
    x = (x+perturb(.097)*[1,0,-1]+perturb(.033)*[.5,-1,.5]).clip(0,1)
    f = inputs(np.concatenate((raw[None],x)))
    goals = np.column_stack([(target[2]-f[:,2])*2, np.log((target[5]+.06)/(f[:,5]+.06)),
                        np.log((target[6]+.045)/(f[:,6]+.045)),(target[7]-target[9]-f[:,7]+f[:,9])*2.5])
    return np.column_stack([f,goals.clip(-.6,.6)])

if __name__=='__main__':
    seen=set()
    with gzip.open(root/'stock.csv.gz','wt') as output, (root/'stock-ids.csv').open('w') as index:
        index.write('shard,pxhere_id,validation\n')
        output.write('photo,validation,augmented,q05,q25,q50,q75,q95,sd,chroma,r,g,b,dark,bright,light,contrast,saturation,warmth\n')
        for shard in shards:
            filename = Path(sys.argv[1])/f'pxhere-{shard:06}.tar'
            with tarfile.open(filename) as archive:
                for k in archive:
                    if not k.name.endswith('.jpg') or k.size>28000000:continue
                    key=int(k.name.split('.')[0])
                    try:raw=measurements(io.BytesIO(archive.extractfile(k).read()))
                    except (OSError, ValueError):continue
                    if raw is None:continue
                    sig=hashlib.sha256((raw*255).round().astype('uint8').tobytes()).digest()
                    if sig in seen:continue
                    seen.add(sig)
                    hold=int(sig[0]<27)
                    index.write(f'{shard},{key},{hold}\n')
                    for i,values in enumerate(measure(key,raw)):
                        output.write(f"{key},{hold},{int(i>0)},"+','.join(f'{v:.5f}' for v in values)+'\n')
            print(shard, len(seen), flush=True)
