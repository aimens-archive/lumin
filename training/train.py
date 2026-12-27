"""Train global corrections on synthetic pairs. No user images are read."""
import numpy as np, json
from sklearn.neural_network import MLPRegressor
from sklearn.metrics import mean_absolute_error
rng=np.random.default_rng(307)
def inputs(x):
    y=x@np.array([.299,.587,.114])
    return np.column_stack([np.percentile(y,[5,25,50,75,95],axis=1).T, y.std(1),np.ptp(x,axis=2).mean(1),x.mean(1)-y.mean(1)[:,None],(y<.065).mean(1),(y>.94).mean(1)])
features=[];targets=[]
for _ in range(120):
    n=128
    u=lambda a,b:rng.uniform(a,b,(n,1,1))
    l=np.clip(rng.normal(size=(n,192,1))*u(.14,.32)+u(.32,.66),0,1)
    clean=np.clip(l+rng.normal(size=(n,192,3))*u(.02,.16)+rng.uniform(-.07,.07,(n,1,3)),0,1)
    gamma=u(.57,1.88);contrast=u(.6,1.35);sat=u(.45,1.65);temp=u(-.11,.11)
    x=(clean**gamma-.5)*contrast+.5
    y=x@np.array([.299,.587,.114])
    x=np.clip(y[:,:,None]+(x-y[:,:,None])*sat+temp*np.array([1,0,-1]),0,1)
    features.append(inputs(x))
    targets.append(np.column_stack([-np.log(gamma[:,0,0]),-np.log(contrast[:,0,0]),-np.log(sat[:,0,0]),-temp[:,0,0]*6]))
X=np.vstack(features);Y=np.vstack(targets);mu=X[:-1024].mean(0);sd=X[:-1024].std(0)
X=(X-mu)/sd
net=MLPRegressor(hidden_layer_sizes=(32,16),activation='tanh',random_state=30,max_iter=150,early_stopping=True).fit(X[:-1024],Y[:-1024])
print('held-out synthetic MAE',mean_absolute_error(Y[-1024:],net.predict(X[-1024:])), 'zero baseline',np.abs(Y[-1024:]).mean())
with open('docs/network.js','w') as f:
    f.write('const colorNet='+json.dumps(dict(mu=mu,sd=sd,w=net.coefs_,b=net.intercepts_),default=lambda v:v.round(7).tolist())+';')
