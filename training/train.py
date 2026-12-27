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
(folder.parent / 'docs/network.js').write_text(
    '// Lumin correction model · CC BY-SA 4.0 · see training/CREDITS.md\nconst colorNet='
    + json.dumps(out, default=lambda v: v.round(7).tolist(), separators=(',', ':')) + ';\n')

