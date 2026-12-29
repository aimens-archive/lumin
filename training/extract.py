"""Extract global color statistics from pairs of attributed photo revisions.
Pass a directory containing <Commons page ID>-0.jpg (newer) and -1.jpg
(older), using the timestamps in sources.csv. Reads pixels only for sampling.
"""
import csv, gzip
from pathlib import Path
import sys
from PIL import Image
import numpy as np

folder = Path(__file__).resolve().parent
pairs = Path(sys.argv[1])
luma = np.array([.299,.587,.114])

def inputs(x):
    y = x @ luma
    return np.column_stack([np.percentile(y,[5,25,50,75,95],axis=1).T,
        y.std(1),np.ptp(x,axis=2).mean(1),x.mean(1)-y.mean(1)[:,None],
        (y<.065).mean(1),(y>.94).mean(1)])

def sample(key):
    rows = []
    for j in range(2):
        with Image.open(pairs / f'{key}-{j}.jpg') as image:
            if image.mode != 'RGB':
                raise ValueError('Expected sRGB thumbnails')
            pixels = np.asarray(image, dtype=np.float64) / 255
            h, w = pixels.shape[:2]
            rows.append(pixels[(np.arange(48)*h//48)[:,None],np.arange(48)*w//48].reshape(-1,3))
    return rows

def aligned(after,before):
    delta = np.abs(after-before).mean()
    return (0.003 < delta < .15 and min((after@luma).std(),(before@luma).std()) > .055
            and np.corrcoef(after@luma, before@luma)[0,1] > .92
            and np.ptp(after, axis=1).mean()>.035)

def examples(key):
    after, before = sample(key)
    if not aligned(after,before):
        raise ValueError('Revisions have changed, verify the source files')
    rng = np.random.default_rng(int(key))
    n = 32
    # Augment sampled RGB distributions, never serialize pixels.
    def variation(a,b):
        return np.r_[0,rng.uniform(a,b,n)][:,None,None]
    samples = ((before**np.exp(variation(-.39,.43))-.5)
               *np.exp(variation(-.29,.22))+.5)
    brightness = (samples@luma)[:,:,None]
    samples = (brightness+(samples-brightness)*np.exp(variation(-.37,.26))
               +variation(-.06,.06)*[1,0,-1]).clip(0,1)
    a = inputs(after[None])[0]
    f = inputs(samples)
    # Relative midtone, contrast, chroma and neutral-axis change.
    y = np.column_stack([(a[2]-f[:,2])*2, np.log((a[5]+.06)/(f[:,5]+.06)),
                         np.log((a[6]+.045)/(f[:,6]+.045)),
                         (a[7]-a[9]-f[:,7]+f[:,9])*2.5])
    return np.column_stack([f,y.clip(-.6,.6)])

if __name__ == '__main__':
    with gzip.open(folder/'examples.csv.gz','wt') as f:
        f.write('photo,validation,augmented,q05,q25,q50,q75,q95,sd,chroma,r,g,b,dark,bright,light,contrast,saturation,warmth\n')
        for row in csv.DictReader((folder/'sources.csv').open()):
            for i,values in enumerate(examples(row['id'])):
                f.write(f"{row['id']},{int(row['split']=='validation')},{int(i>0)},"+
                        ','.join(f'{v:.6f}' for v in values)+'\n')

    with (folder/'finished.csv').open('w') as finished:
        for row in csv.DictReader((folder/'sources.csv').open()):
            if row['split']=='train':
                values=inputs(sample(row['id'])[0][None])[0]
                finished.write(row['id']+','+','.join(f'{v:.6f}' for v in values)+'\n')
