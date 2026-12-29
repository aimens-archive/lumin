"""Fit the small in-browser correction network. Run from the repository root.

The supplied numeric table has one group per photograph, with the actual
revision first, then simulated variations of that same original. No photos
are needed for retraining. Use extract.py to regenerate the table.
"""
import json
from pathlib import Path
import numpy as np
from sklearn.neural_network import MLPRegressor

folder = Path(__file__).resolve().parent
table = np.loadtxt(folder / 'examples.csv.gz', delimiter=',', skiprows=1)
group, validation, changed = table[:, :3].T
features, targets = table[:, 3:15], table[:, 15:]
train = validation == 0
assert not set(group[train]) & set(group[~train])
mu, sd = features[train].mean(0), features[train].std(0)
x = ((features - mu) / sd).clip(-3, 3)
# Original pairs get 24 times the influence of any one perturbation.
indices = np.repeat(np.where(train)[0], np.where(changed[train] == 0, 24, 1))
model = MLPRegressor(hidden_layer_sizes=(24,12), activation='tanh', alpha=.32,
                     random_state=307, max_iter=400, tol=1e-5, n_iter_no_change=12)
model.fit(x[indices], targets[indices])
pred = model.predict(x).clip(-.65, .65)
# Taper small uncertain predictions to avoid over-correcting a finished shot.
taper = .21
pred *= np.minimum(1,(pred/taper)**2)
print('photographs by split:', len(set(group[train])), len(set(group[~train])))
for flag in (0, 1):
    selection = (~train) & (changed == flag)
    print('augmented' if flag else 'real revisions',
          'held-out parameter MAE', np.abs(pred[selection] - targets[selection]).mean().round(5),
          'no correction', np.abs(targets[selection]).mean().round(5))
out = dict(taper=taper, mu=mu, sd=sd, w=model.coefs_, b=model.intercepts_)
# Learn an additional scoring function from released stock photographs, their
# simulated corruptions and real revision pairs. Keep the small revision-only
# expert separate so inference can limit how much simulated data contributes.
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import roc_auc_score
stock = np.loadtxt(folder/'stock.csv.gz',delimiter=',',skiprows=1)
use = stock[:,1]==0
assert not set(stock[use,0]) & set(stock[~use,0])
X = stock[:,3:15]
y = stock[:,15:]
center, spread = X[use].mean(0), X[use].std(0)
def scale(samples):
    return ((samples-center)/spread).clip(-4,4)
def export(fit):
    return dict(mu=center,sd=spread,w=fit.coefs_,b=fit.intercepts_)
# The positive class is a finished photo. No beauty scores are assumed.
# Reweight authentic revisions as positive examples of a photographer's choices.
finished = np.loadtxt(folder/'finished.csv',delimiter=',')
assert np.array_equal(finished[:,0],group[train & (changed==0)])
positive = finished[:,1:]
idx = np.repeat(np.where(use)[0],np.where(stock[use,2]==0,6,1))
samples=np.concatenate([X[idx], np.repeat(positive,3,axis=0)])
labels=np.r_[stock[idx,2]==0, np.ones(len(positive)*3)]
judge = MLPClassifier(hidden_layer_sizes=(24,12),activation='tanh',alpha=.15,
    max_iter=95,random_state=99,tol=.00003,n_iter_no_change=8,batch_size=512)
judge.fit(scale(samples),labels)
out['judge']=export(judge)
rated=judge.predict_proba(scale(X[~use]))[:,1].reshape(-1,11)
print('Stock train and held-out',sum(use)//11,sum(~use)//11)
print('Holdout ROC AUC',roc_auc_score(stock[~use,2]==0,rated.flatten()))
print('Unmodified scored above same-photo corruption',np.mean(rated[:,:1]>rated[:,1:]))
# Equalize neutral examples and simulated changes to discourage the model
# from assuming all photos need a strong edit.
ids=np.repeat(np.where(use)[0],np.where(stock[use,2]==0,8,1))
correct = MLPRegressor(hidden_layer_sizes=(32,16),activation='tanh',alpha=.012,
    random_state=102,max_iter=110,tol=.000006,n_iter_no_change=11,batch_size=512)
correct.fit(scale(np.vstack([X[ids],features[indices]])),np.vstack([y[ids],targets[indices]]))
out['restoration']=export(correct)
idx=(~use)&(stock[:,2]==1)
print('Holdout stock restoration MAE',np.abs(correct.predict(scale(X[idx]))-y[idx]).mean(),np.abs(y[idx]).mean())
(folder.parent / 'docs/network.js').write_text(
    '// Lumin correction model · CC BY-SA 4.0 · see training/CREDITS.md\nconst colorNet='
    + json.dumps(out, default=lambda v: v.round(7).tolist(), separators=(',', ':')) + ';\n')

