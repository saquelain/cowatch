"""the body the skeleton belongs to: ZK=walker|runner|brute, or nothing for the one the clothes were sewn on"""
from base import *
import zk
SOLE=.03; V,VT,F,FT,G,_b=zk.body(os.environ.get('ZK',''))
J=joints(V,F,G); NAMES,W=weights(len(V)); S='mixamorig:'
BONE=np.array([n[len(S):] for n in NAMES]); DOM=BONE[W.argmax(1)]
def h(n): return J[S+n]['head']
def t(n): return J[S+n]['tail']
