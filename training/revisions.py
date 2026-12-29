"""Estimate likely changes on lightly processed inputs, using actual edits.
python training/revisions.py <sources directory> <revisions directory>
python training/revisions.py --fit-only regenerates the JS from published stats.
"""
import sys, csv
import numpy as np
from pathlib import Path
import extract
from recovery import inline

root=Path(__file__).resolve().parent
data=root/'changes.csv'

def measure():
    with data.open('w') as out:
        out.write('photo,validation,q05,q25,q50,q75,q95,sd,chroma,r,g,b,dark,bright,low,mid,high,color,red,blue\n')
        for name,folder in zip(('sources','revisions'),sys.argv[1:3]):
            extract.pairs=Path(folder)
            for row in csv.DictReader((root/f'{name}.csv').open()):
                after,before=extract.sample(row['id'])
                assert extract.aligned(after,before)
                a,b=extract.inputs(np.array([after,before]))
                # Take changes of distribution, independent of small crop shifts.
                tone=255*(a[1:4]-b[1:4])
                sat=np.log((a[6]+.03)/(b[6]+.03))
                balance=255*(a[[7,9]]-b[[7,9]]*np.exp(sat))
                values=np.r_[b,tone,sat,balance]
                out.write(f"{row['id']},{int(row['split']=='validation')},"+
                          ','.join(f'{v:.6f}' for v in values)+'\n')

def fit():
    rows=np.loadtxt(data,skiprows=1,delimiter=',')
    train=rows[rows[:,1]==0]
    x,y=train[:,2:14],train[:,14:]
    mu,sd=x.mean(0),x.std(0).clip(.032,None)
    def basis(x):return np.c_[np.ones(len(x)),((x-mu)/sd).clip(-3,3)]
    # Huber IRLS with shrinkage. Limit the influence of a dramatic re-edit
    # and keep the output conservative where few examples are comparable.
    X=basis(x)
    bias=np.diag([6]+[.7*len(train)]*x.shape[1])
    W=[]
    for target,threshold in zip(y.T,[3.5,4,3.5,.055,2,2]):
        weights=np.ones(len(target))
        for _ in range(12):
            weighted=X.T*weights
            coef=np.linalg.solve(weighted@X+bias,weighted@target)
            weights=np.minimum(1,threshold/np.maximum(1e-6,np.abs(target-X@coef)))
        W.append(coef)
    weights=np.array(W).T
    inline('revisionModel',dict(mu=mu.round(6).tolist(),sd=sd.round(6).tolist(),
          w=[weights[1:].round(6).tolist()],b=[weights[0].round(6).tolist()]))
    print('Real revisions',len(train),'training,',len(rows)-len(train),'reserved for evaluation.')

if __name__=='__main__':
    if '--fit-only' not in sys.argv:measure()
    fit()
