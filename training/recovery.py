"""Estimate a distribution over likely corrections before rendering any trials.
Usage: python training/recovery.py <directory with PxHere shards> [--fit-only]
Uses the existing training/stock-ids.csv split. The temporary NumPy cache in
the shard directory contains measurements only and can be deleted after fitting.
"""
import csv, json, sys, io, tarfile
from pathlib import Path
import numpy as np
from PIL import Image
from stock import shards, measurements
from sklearn.neural_network import MLPRegressor

root = Path(__file__).resolve().parent
folder = Path(sys.argv[1])
cache = folder/'recovery.npz'

def features(x):
    y = x @ np.array([.299,.587,.114])
    color = np.ptp(x,axis=2)
    lo,hi = x.min(2),x.max(2)
    return np.column_stack([
        np.percentile(y,[1,5,20,50,80,95,99],axis=1).T,y.std(1),
        color.mean(1), np.percentile(color,[50,90],axis=1).T,
        np.percentile(lo,[1,10],axis=1).T,np.percentile(hi,[90,99],axis=1).T,
        (y<.05).mean(1),(y>.95).mean(1),
        (lo<.02).mean(1),(hi>.98).mean(1),
        x.mean(1)-y.mean(1)[:,None],np.percentile(x,5,axis=1),np.percentile(x,95,axis=1)
    ])

def measure(key, raw):
    rng = np.random.default_rng(key)
    # Balanced mix of single defects, combined defects and untouched shots.
    n=24
    changes=rng.uniform(-1,1,(n,4))*[.64,.38,.65,.075]
    changes[:5,:]=0
    for i in range(5,17):
        changes[i,np.arange(4)!=(i%4)]=0
    changes[:,1]=np.minimum(changes[:,1],.19)
    gamma, contrast, saturation, cast = changes.T[:,:,None,None]
    x=(raw[None]**np.exp(gamma)-.5)*np.exp(contrast)+.5
    y=(x@np.array([.299,.587,.114]))[:,:,None]
    x=(y+(x-y)*np.exp(saturation)+cast*[1,0,-1]).clip(0,1)
    return features(x),-changes*[1.7,3,1.55,13]

def extract():
    index={(int(r['shard']),int(r['pxhere_id'])):int(r['validation'])
           for r in csv.DictReader((root/'stock-ids.csv').open())}
    rows=[]
    for shard in shards:
        with tarfile.open(folder/f'pxhere-{shard:06}.tar') as stream:
            for record in stream:
                if not record.name.endswith('.jpg'):continue
                key=int(record.name.split('.')[0])
                if (shard,key) not in index:continue
                x=measurements(io.BytesIO(stream.extractfile(record).read()))
                rows.append((*measure(key,x),index.pop((shard,key))))
        print('Measured',len(rows),flush=True)
    assert not index
    x,y,validation=map(np.array,zip(*rows))
    np.savez(cache,x=x,y=y,validation=validation)

def inline(name,model):
    file=root.parent/'docs'/'color.js'
    block='const '+name+' = '+json.dumps(model,separators=(',',':'),allow_nan=False)
    rows=file.read_text().splitlines()
    rows=[line for line in rows if not line.startswith('const '+name+' = ')]
    file.write_text(block+'\n'+'\n'.join(rows)+'\n')

def fit():
    data=np.load(cache)
    valid=data['validation'].astype(bool)
    x,y=data['x'],data['y']
    train=x[~valid].reshape(-1,x.shape[-1])
    mu=train.mean(0)
    sd=train.std(0).clip(.02,None)
    def norm(x):return ((x-mu)/sd).clip(-4,4)
    net=MLPRegressor(hidden_layer_sizes=(32,20),activation='tanh',alpha=.09,
                     batch_size=384,max_iter=88,random_state=19,learning_rate_init=.003)
    net.fit(norm(train),y[~valid].reshape(-1,4))
    test=x[valid].reshape(-1,x.shape[-1])
    goal=y[valid].reshape(-1,4)
    print('Mean absolute error on held-out inputs',np.abs(net.predict(norm(test))-goal).mean(0))
    print('Baseline',np.abs(goal).mean(0))
    inline('recoveryNet',dict(mu=mu.round(6).tolist(),sd=sd.round(6).tolist(),
        w=[v.round(6).tolist() for v in net.coefs_],b=[v.round(6).tolist() for v in net.intercepts_]))

if __name__=='__main__':
    if '--fit-only' not in sys.argv:extract()
    fit()
