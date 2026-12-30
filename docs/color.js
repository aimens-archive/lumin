const revisionModel = {"mu":[0.134637,0.313796,0.482061,0.64544,0.811439,0.217235,0.172963,-0.002048,0.003799,-0.014192,0.039719,0.019947],"sd":[0.080014,0.123792,0.155802,0.145305,0.111027,0.042791,0.087976,0.05312,0.032,0.078944,0.073198,0.05709],"w":[[[-0.282749,-0.337615,-0.275415,-0.002929,0.009295,-0.007037],[-0.168722,-0.164079,-0.133581,-0.002532,-0.013633,0.071363],[-0.225109,-0.415165,-0.373027,-0.004148,-0.053466,0.081914],[-0.005693,-0.137722,-0.301468,-0.002506,-0.000538,0.059853],[-0.224838,-0.349329,-0.455727,-0.002452,0.005669,-0.018875],[0.042433,-0.061053,-0.269324,-0.001077,-0.00907,0.016392],[-0.481435,-0.581772,-0.614364,-0.010203,-0.032549,0.107949],[-0.063855,0.061518,0.074854,0.001679,-0.101546,0.069629],[-0.009568,-0.088244,-0.115809,-0.002066,0.085611,-0.013868],[0.158388,0.10477,0.138227,0.001795,0.009842,-0.10964],[-0.013306,0.075488,0.052734,-0.001944,0.034562,-0.012817],[-0.052236,-0.078138,-0.233967,-0.001329,-0.019633,-0.006177]]],"b":[[1.121397,1.078019,1.113479,0.016316,-0.102039,0.071248]]}
const recoveryNet = {"mu":[0.098141,0.158695,0.279928,0.459673,0.646189,0.788168,0.868879,0.202233,0.215972,0.201529,0.383859,0.046078,0.111937,0.83303,0.933429,0.039975,0.023081,0.108071,0.052113,0.020054,0.0012,-0.058777,0.162924,0.149748,0.107812,0.828762,0.79603,0.755353],"sd":[0.093301,0.123624,0.158707,0.173461,0.162364,0.134382,0.110927,0.060196,0.139748,0.158855,0.218483,0.067768,0.118366,0.131927,0.082001,0.088448,0.061448,0.190074,0.11022,0.08778,0.035331,0.128597,0.144942,0.12801,0.125603,0.140954,0.140811,0.210129],"w":[[[-0.094609,0.441832,-0.057484,-0.034761,-0.172145,-0.623137,0.047329,0.295634,-0.084053,0.20225,0.015025,-0.001853,-0.274222,0.199015,0.281137,-0.063154,-0.146787,0.123957,0.105632,0.077809,0.335894,0.42627,0.474845,0.3977,0.006674,0.362726,0.015015,0.446113,0.045849,0.022061,-0.866891,-0.202912],[0.035909,0.121232,0.087371,0.117012,0.063979,0.352731,0.277651,-0.779301,0.07065,-0.038633,-0.102098,0.067536,0.357193,-0.003981,-0.040314,-0.113488,-0.072803,0.073949,-0.543209,0.046095,-0.116556,-0.269541,0.189359,-0.0819,0.455805,-0.065078,-0.043411,-0.30777,0.295321,-0.173406,0.225773,0.186875],[0.05301,-0.007609,0.034355,-0.078036,-0.272504,0.022115,0.07722,-0.108569,-0.007558,-0.126495,0.174477,-0.006796,0.090483,-0.199406,-0.046327,-0.032925,0.092239,0.134882,-0.089487,0.011416,-0.225821,-0.175749,0.069018,-0.099732,-0.056419,-0.189556,-0.010473,-0.03441,0.057777,-0.11694,0.04145,-0.000747],[-0.016372,0.127849,-0.231111,-0.08757,-0.353676,0.040875,-0.181083,0.031349,0.028241,0.077795,0.21014,0.060104,-0.003763,-0.062376,0.051314,-0.091153,0.301757,0.172118,-0.01882,-0.121841,0.086123,-0.16391,-0.08415,-0.056832,0.02712,-0.036775,-0.075733,-0.004416,0.044353,-0.07184,0.048166,-0.214571],[0.027897,0.11255,-0.084179,-0.044256,-0.22979,-0.047161,-0.063334,-0.009497,-0.093317,-0.16623,0.113202,-0.015959,0.067271,0.020651,-0.110055,-0.151006,0.107967,-0.067428,-0.026116,0.067087,-0.083407,-0.061905,-0.0239,-0.054008,0.08832,0.122996,0.010461,0.090734,-0.133357,-0.172103,0.011542,-0.069396],[0.103944,-0.155203,-0.135124,0.023576,0.003877,-0.256334,-0.101862,-0.025128,-0.304623,0.079268,0.04882,-0.1352,0.006077,-0.200135,-0.052761,0.016736,-0.132945,0.046492,-0.00115,0.141148,-0.094982,0.141822,0.003071,0.067028,-0.042986,-2.4e-05,0.070823,0.144773,-0.123072,-0.0315,-0.0279,-0.010763],[-0.638401,0.033238,-0.059129,-0.117281,0.182038,0.395388,-0.06908,-0.098478,-0.094566,0.121773,0.136179,0.286279,0.071491,-0.102523,-0.342016,0.150678,-0.247159,0.025553,-0.180548,-0.172555,-0.054935,-0.11448,0.082537,-0.063739,0.021962,-0.022981,0.027586,-0.072429,-0.015719,-0.00098,-0.072301,0.081621],[0.014416,0.162721,-0.190268,0.036136,0.169916,-0.146231,-0.091911,-0.035523,-0.029999,0.021804,-0.260306,-0.042669,0.337527,0.203083,-0.217426,-0.09741,0.163664,0.083596,-0.004971,0.228572,0.013093,-0.025448,0.015515,-0.11136,0.047629,0.097169,-0.033303,-0.049124,-0.041574,-0.203143,0.006483,-0.003007],[-0.098732,-0.017696,-0.020582,-0.233977,0.039342,0.019234,0.000443,0.043976,-0.081692,-0.074618,0.000207,0.087139,-0.019723,-0.069768,-0.120682,0.131395,0.023894,-0.367093,-0.209294,-0.153563,-0.129038,0.128342,-0.093829,-0.001136,-0.07861,-0.166521,0.057978,-0.0146,0.069009,0.051498,-0.049853,0.148068],[0.017561,0.133621,0.007031,-0.187351,0.056581,0.078792,-0.052862,0.005091,-0.09253,-0.148427,0.028376,0.006742,-0.076707,-0.228593,-0.240494,-0.063192,0.16282,-0.105603,-0.125655,-0.172644,-0.07687,0.129639,0.012246,-0.053297,-0.100142,-0.118645,0.026097,0.033192,-0.037923,-0.050884,0.073864,0.32021],[-0.134337,0.260276,0.523891,-0.111875,0.110838,-0.292953,0.161835,0.019118,0.450898,0.069707,0.225709,-0.070311,0.132662,0.163711,-0.100856,0.066311,0.055589,-0.10622,-0.139657,-0.118323,-0.008473,-0.160571,0.037364,0.065898,0.209066,0.073996,-0.123978,-0.22321,0.380993,0.035283,-0.024791,0.023162],[-0.322176,0.249674,0.101871,-0.035648,0.429901,-0.222971,-0.329913,0.161304,-0.27267,0.142829,0.132037,0.009715,0.349506,0.230376,0.059646,0.172483,0.064712,-0.020672,0.249044,-0.077962,0.081987,-0.123931,-0.044153,0.038783,0.020263,-0.195493,-0.153225,-0.279714,-0.300157,-0.023681,-0.372374,-0.0598],[-0.105059,-0.092345,0.122576,0.187157,-0.034909,0.038404,-0.180355,-0.06618,0.276472,-0.016814,0.092706,-0.072943,-0.159789,0.092386,0.047736,0.045988,0.070624,0.19913,0.301967,-0.23884,-0.169453,0.047123,-0.029578,0.186165,-0.028829,-0.044722,-0.072339,-0.278893,-0.023087,0.078428,0.021475,0.035394],[0.010157,-0.102842,0.112472,0.164407,-0.045518,-0.166263,-0.020972,0.024518,0.183062,0.021667,0.165591,-0.10627,-0.010221,0.104691,0.016338,-0.215,-0.266621,-0.114958,0.216602,-0.088011,-0.000356,0.044897,-0.016092,0.082342,-0.137515,-0.052274,0.13398,-0.132828,-0.137421,-0.16029,0.045505,0.029822],[-0.58646,-0.012338,0.003136,0.115622,-0.134847,0.13101,-0.01627,-0.063772,0.006345,-0.168744,-0.099242,-0.185679,-0.20127,0.017136,0.020009,-0.052722,0.104023,0.20695,0.103382,-0.076764,-0.111807,0.058925,0.086092,-0.161705,-0.011016,-0.03306,-0.128708,0.023342,-0.073498,0.104544,-0.30127,-0.304218],[0.048261,-0.192445,0.198837,0.008542,-0.246151,0.055777,0.018677,0.462888,-0.060051,-0.102827,0.215192,-0.023023,-0.193582,-0.034194,-0.020552,-0.052098,-0.196808,-0.02442,0.034315,-0.008177,-0.071507,-0.423181,-0.116017,-0.234074,-0.366865,-0.012875,0.056998,0.109511,0.000343,0.035867,-0.060672,0.127246],[-0.444726,-0.186056,-0.258231,-0.080707,-0.052912,-0.041399,-0.025541,-0.032779,-0.100062,0.202919,0.071182,0.006066,0.108593,-0.036684,-0.021321,0.204805,0.097461,0.037052,-0.094471,0.026319,-0.051117,0.026613,0.01419,-0.058114,0.008558,0.025953,0.01922,0.042368,0.093746,0.153973,-0.057959,0.051657],[0.076939,0.224203,-0.097887,-0.098159,-0.002548,0.093075,0.158725,0.036926,-0.106037,0.054466,-0.293508,0.035803,-0.151785,-0.319059,-0.268102,0.029101,-0.129432,0.174451,-0.001849,-0.259115,0.296981,0.207792,-0.043782,-0.038969,0.044549,-0.143861,0.119973,0.109144,0.062211,-0.106611,-0.067035,-0.267866],[0.022378,0.048676,0.077117,0.089533,-0.009924,0.114464,-0.102372,0.076835,0.063531,-0.574229,-0.004279,-0.009143,-0.095244,-0.108884,-0.131597,-0.130157,-0.048295,0.013303,0.007667,-0.032031,-0.054844,0.155859,0.004641,-0.009884,0.013161,-0.064583,0.042934,0.026765,-0.051912,-0.088763,-0.184842,-0.37928],[-0.012872,-0.05681,0.06371,0.078538,0.084475,-0.00324,-0.094432,0.081405,-0.039921,-0.030382,-0.075525,0.190621,-0.124625,0.13324,0.05828,0.077795,0.048,0.111853,0.047445,0.303803,0.196437,-0.091217,-0.005349,-0.028972,0.390851,-0.117098,-0.080749,0.19177,0.026666,-0.034901,0.000695,-0.00888],[-0.06245,-0.0287,-0.108548,0.196552,-0.003061,0.026489,0.157211,-0.0296,-0.074641,-0.057744,0.026169,-0.17182,0.060096,-0.044762,0.038359,-0.042225,-0.261399,-0.045215,0.134091,-0.613963,-0.046815,0.18704,0.037717,0.137576,-0.293019,0.06538,0.125835,0.001339,-0.02579,0.139101,-0.021266,-0.06639],[-0.033774,0.036981,-0.04826,-0.200256,-0.127735,-0.006593,0.00735,-0.042935,0.132954,0.046122,-0.066548,-0.161744,0.130035,-0.008726,-0.286652,-0.069261,0.196028,-0.336766,-0.194666,0.31676,-0.207392,-0.117959,0.012206,-0.063388,-0.284332,0.058993,-0.090712,-0.153115,-0.034923,0.008487,0.125985,-0.012523],[-0.00322,-0.238884,-0.089953,-1.158412,0.153023,0.336665,0.210697,-0.131793,-0.183458,-0.165559,0.173881,-0.21701,0.036722,0.019937,0.101135,-0.056124,-0.043074,0.106298,0.302215,0.13916,-0.019283,0.182228,-0.16354,0.019023,0.031952,0.143234,0.001965,0.496534,-0.148836,-0.074215,0.03623,0.233202],[0.11567,0.138104,-0.091722,0.361697,0.040709,0.194885,0.213928,-0.415235,0.091964,0.090267,-0.221638,0.190084,-0.197168,0.146142,-0.356407,0.110283,-0.066762,0.047074,0.060355,0.154684,-0.314604,-0.070006,0.456983,0.196324,0.008155,0.141278,0.286341,0.067606,0.066593,-0.1538,-0.172282,0.058843],[0.08455,0.087288,-0.023928,0.152538,-0.238699,0.243398,0.194037,-0.133072,-0.207813,0.219579,-0.125424,0.056872,-0.234836,0.059882,-0.195492,-0.351237,-0.266065,-0.482864,-0.801505,0.117201,-0.268505,-0.028823,-0.219622,0.142416,0.078323,-0.043436,0.265853,0.35385,-0.016338,0.136535,-0.303881,-0.15601],[0.057427,0.042705,0.411163,0.007217,-0.114212,-0.141647,0.090852,-0.128567,0.019153,0.202381,-0.013974,0.941374,0.120683,-0.065533,0.001642,0.061622,-0.216758,0.019742,-0.022078,0.113181,-0.082527,0.150102,-0.03075,0.022707,-0.054919,-0.301254,-0.024973,-0.027381,-0.01114,-0.092074,-0.066322,-0.088165],[-0.197899,0.096522,-0.112395,-0.131983,0.109669,-0.024805,-0.046208,0.047688,0.021576,0.068698,0.093641,-0.338446,0.092032,0.132966,0.006861,-0.010203,-0.213496,-0.03664,-0.051625,0.003409,0.036675,-0.000922,-0.063974,0.011759,0.208912,0.115064,-0.005038,-0.133397,0.187946,-0.106938,0.022312,0.038119],[0.153576,-0.033198,-0.211008,-0.077692,-0.077964,-0.050924,-0.103275,0.066431,0.108483,-0.014714,0.018791,-0.705737,-0.290495,-0.026341,0.092656,-0.073014,-0.166999,-0.056474,0.009332,-0.072347,0.106855,-0.137847,-0.087664,-0.043832,-0.067873,-0.010887,-0.153641,-0.096794,0.127362,0.074645,-0.056646,-0.026985]],[[0.084044,-0.044625,0.06414,0.034895,0.267033,0.226332,0.041585,-0.071585,0.31535,-0.298647,-0.339494,0.057785,-0.007671,0.141917,0.071767,0.008316,0.11302,-0.163531,-0.270388,-0.300595],[0.145945,0.042485,-0.029646,-0.020079,0.091947,-0.012475,0.009027,0.047511,0.287685,0.116836,-0.17935,0.219648,0.304845,-0.284613,0.094635,-0.102981,0.094519,0.065813,0.17831,0.245652],[-0.179858,0.032987,0.088352,-0.09332,-0.008212,-0.022454,0.291619,0.086343,0.171473,-0.302199,0.056827,0.008171,-0.192135,0.119266,-0.242328,0.026969,0.052377,-0.434456,0.158656,0.03279],[0.345693,0.140624,-0.123287,-0.085875,-0.252067,-0.051754,0.322363,-0.333352,-0.061475,0.060986,0.093035,0.600973,0.401884,0.089893,-0.091101,-0.346498,0.123875,-0.116229,-0.266868,0.013727],[-0.011236,-0.189129,-0.192281,-0.076823,0.17701,-0.228101,0.086626,0.151773,-0.31518,0.057468,-0.001317,0.147386,0.249068,-0.102845,-0.140173,0.262472,0.076474,-0.087249,-0.110613,-0.19266],[-0.121247,-0.350496,-0.188805,0.087972,-0.313326,-0.244322,-0.065315,0.371869,-0.050067,0.025874,0.25671,0.175183,0.312757,-0.044822,-0.026909,-0.131143,-0.148544,0.142158,-0.158352,0.049571],[0.238736,-0.070248,-0.124234,0.098321,-0.108464,0.139947,-0.127736,0.106851,-0.2434,0.0455,0.037635,0.008726,0.056263,0.035478,-0.016129,-0.227609,-0.181883,0.06043,0.132333,0.165526],[0.280985,-0.151906,-0.224308,-0.140611,0.259252,0.298519,0.006513,0.124795,0.280637,-0.068531,0.03219,-0.226651,-0.098616,0.188638,-0.00505,0.154534,0.122897,0.135117,-0.02405,-0.128233],[0.006321,-0.013407,0.115446,0.086628,-0.170976,-0.177098,0.277385,0.01442,-0.005633,-0.147573,0.12096,0.044745,0.239194,-0.123592,-0.004601,0.053894,0.002101,-0.010523,0.272785,-0.132079],[-0.120959,0.147819,-0.176247,0.128146,-0.050007,0.148174,0.141096,-0.150661,0.089778,0.013673,-0.303678,-0.101883,0.095762,-0.263277,-0.118377,-0.116308,0.220335,-0.095741,0.08336,0.095564],[-0.086169,0.215566,-0.196755,-0.161663,0.0297,0.001046,0.254583,0.221503,0.212263,0.167307,-0.039417,-0.09464,-0.018439,0.095393,-0.072173,0.084638,-0.023952,-0.053781,-0.148402,0.171815],[-0.262473,0.401008,0.233672,0.114139,-0.082334,0.086713,-0.292736,0.199134,-0.219098,-0.698441,0.201455,-0.138606,-0.388012,0.02905,-0.420165,-0.371681,-0.11788,-0.105238,0.195354,0.12499],[-0.274505,0.125261,-0.169222,-0.038032,-0.078263,0.122162,0.059752,0.167465,-0.012643,-0.002993,-0.232727,-0.111353,0.414933,0.300447,-0.237717,-0.178178,-0.201924,-0.180636,0.214921,-0.35545],[-0.129949,-0.039842,-0.27544,-0.015333,-0.048165,0.021046,0.032836,0.267545,-0.018344,-0.108247,-0.30669,-0.038844,0.192558,-0.395025,0.03408,-0.273016,0.138999,0.010966,0.096267,-0.021192],[-0.123442,0.07977,0.11536,-0.164116,0.12962,0.20137,0.152745,-0.105142,0.316536,0.118277,-0.410919,0.018653,-0.047415,0.091889,-0.155459,0.241043,0.174162,0.044033,-0.001102,-0.1667],[-0.024221,0.11853,0.129783,0.006444,0.217428,-0.057335,-0.042077,0.0406,0.256077,0.256719,-0.000682,-0.188672,0.156179,0.145621,-0.168923,0.271489,0.029497,-0.126986,-0.083665,-0.23035],[-0.029206,-0.1466,-0.063779,-0.006535,-0.35612,-0.064709,-0.059877,-0.017274,-0.220802,-0.057825,-0.156299,-0.147584,0.015881,-0.270255,-0.062034,0.106227,0.094099,-0.064487,0.077091,-0.221511],[-0.151082,-0.134796,0.128676,-0.061352,-0.176997,-0.163013,0.117173,0.222102,0.027606,-0.05489,0.27033,-0.0251,-0.22955,-0.164204,0.07171,0.16825,-0.325086,0.062863,0.171955,-0.086908],[-0.330852,0.138726,0.20407,-0.051255,0.210523,0.030246,-0.322299,0.282129,-0.038029,-0.016536,-0.058679,-0.351778,0.032554,0.069898,-0.018613,0.506047,-0.188235,0.194396,-0.232321,0.025332],[0.250467,-0.166144,0.061507,0.036999,-0.025389,0.125134,-0.147359,0.209079,-0.227097,-0.084898,0.034973,0.044433,0.041402,0.080982,0.305433,-0.242076,-0.007126,-0.298947,-0.106924,0.153102],[0.127928,-0.12441,0.15937,-0.042746,0.112584,-0.219072,0.187441,-0.215813,0.346274,0.175494,-0.052237,-0.034774,-0.012687,0.206978,-0.044581,0.201537,0.17768,-0.005695,-0.056861,0.078415],[0.18537,0.057093,0.232005,-0.000452,-0.071036,-0.061762,-0.185681,0.033504,0.18244,-0.067233,-0.217477,-0.171904,-0.338382,-0.058171,-0.035838,0.067466,0.332849,0.190785,0.057909,0.029862],[0.002635,-0.125401,0.236436,0.077166,0.105935,0.205356,0.209701,0.257928,0.100366,-0.007077,-0.194646,-0.062309,-0.238387,-0.389675,0.247506,-0.12444,0.084106,0.08436,0.131653,-0.214494],[0.245348,-0.031762,-0.076986,0.173742,0.039409,0.155681,-0.142429,0.030731,0.124038,-0.013256,-0.367297,0.063842,0.047481,-0.060126,-0.122581,0.219771,0.276327,0.042972,-0.065026,0.127619],[-0.042949,0.170987,-0.241901,-0.132339,-0.217704,-0.077125,0.317422,-0.191616,-0.045071,0.150952,-0.183047,0.011574,0.120078,0.027725,-0.024362,-0.077138,0.006546,0.142553,-0.065479,-0.040652],[0.166848,-0.079755,-0.004141,-0.129875,-0.063444,0.163173,-0.23704,0.125315,0.083097,0.323808,-0.165948,0.067228,0.141341,-0.17238,0.10927,0.124263,0.135325,0.203682,0.19572,0.120062],[0.240792,0.098956,0.159375,0.125615,0.096915,0.01733,-0.226977,0.002023,0.030664,0.057442,0.031329,0.131024,-0.030006,-0.00565,-0.120152,-0.092015,-0.081162,0.188321,-0.043992,0.115307],[0.171307,-0.057768,0.129508,-0.147156,0.169466,0.156293,-0.375044,-0.017918,0.058058,0.029557,-0.12094,-0.216811,-0.409937,-0.052521,0.171136,-0.183649,0.221943,0.157511,0.041225,0.347937],[0.349161,0.010686,0.061025,6e-05,0.100478,-0.041452,0.202187,-0.009177,-0.224069,0.0681,0.18543,-0.049248,0.167434,0.111478,0.080251,-0.088343,0.01168,-0.131058,0.350244,-0.009403],[0.132268,-0.050837,0.050954,-0.072038,0.153775,0.158096,-0.075644,-0.333861,0.191312,0.131042,-0.024479,-0.155134,0.128729,0.198505,-0.012041,0.029661,0.121174,-0.095523,-0.060351,0.127326],[-0.260796,0.007911,0.151645,0.103968,-0.335317,-0.337086,0.050057,0.027814,-0.204898,-0.137669,0.26332,-0.032626,-0.002866,0.098996,-0.065121,-0.218793,0.061714,-0.133078,0.023338,-0.171777],[-0.159087,-0.120097,-0.129149,0.059476,0.18751,-0.054535,0.006293,0.119749,-0.014086,0.088275,-0.076938,-0.105221,0.234553,0.007527,-0.323499,-0.049657,0.084108,-0.171776,-0.100196,-0.040324]],[[-0.23349,0.148162,-0.166309,0.329297],[0.190079,-0.035536,0.136836,-0.199652],[0.095646,-0.184477,-0.276361,-0.343487],[0.052021,-0.070861,0.042128,-0.171301],[-0.166134,0.394742,0.044057,-0.181939],[-0.14279,0.523288,-0.080265,-0.162266],[0.245242,0.153116,-0.276994,0.428073],[0.324381,0.1569,-0.160452,-0.409146],[0.375838,0.49448,-0.069571,0.125362],[-0.022899,-0.04845,0.022363,0.4924],[0.12899,0.261233,0.010483,-0.07498],[0.072662,-0.246886,-0.23461,0.26087],[0.050305,-0.004783,0.076385,-0.617407],[0.088159,-0.606223,-0.066283,0.070651],[0.198562,-0.041468,-0.192547,-0.420003],[-0.254635,-0.246981,-0.176595,-0.563244],[0.353392,-0.057471,0.031035,-0.0058],[0.258633,-0.078649,0.101684,-0.127758],[-0.031335,-0.101544,-0.368239,-0.181379],[0.298795,-0.349145,0.008687,-0.154481]]],"b":[[0.634308,-0.29273,0.226129,-0.684831,0.125724,0.454104,-0.27834,-0.246637,0.401419,0.02745,-0.328636,0.458604,-0.303951,0.550232,-0.134048,-0.476152,0.103664,0.215776,-0.665125,-0.141227,-0.060118,0.048731,0.797613,-0.096512,-0.104328,-0.375214,-0.186211,-0.000678,-0.087236,-0.514366,-0.178532,0.196552],[-0.151299,-0.056177,-0.122494,-0.165668,-0.354121,-0.299451,0.477987,0.417863,-0.414247,0.074768,0.040554,0.447192,-0.485611,-0.273664,0.464184,-0.340577,0.158256,-0.329762,0.022276,-0.346482],[-0.293036,-0.056094,0.356654,-0.422836]]}
// Tonal ranges are evaluated on the source, so their boundaries do not move
// when another slider changes the exposure. Cache the soft masks in tables.
const toneBands = Array.from({length:256}, (_, i) => {
 const x=i/255
 return [1-smooth(x/.27), smooth(x/.24)*(1-smooth((x-.24)/.34)),
         smooth((x-.42)/.34)*(1-smooth((x-.76)/.24)), smooth((x-.73)/.27)]
})
function toneOffsets(a){
 if(!(a.Blacks||a.Shadows||a.Highlights||a.Whites))return null
 return Float32Array.from(toneBands,([black,dark,light,white])=>
   black*.3*a.Blacks+dark*.52*a.Shadows+light*.52*a.Highlights+white*.3*a.Whites)
}
function noiseAt(index){
 let seed=Math.imul(index+5381,0x9e3779b1)
 seed=Math.imul(seed^(seed>>>16),0x21f0aaad)
 return ((seed^(seed>>>15))>>>0)/4294967296-.5
}
function exposureRoll(v,gain){
 if(gain<=1)return v*gain
 const knee=177+32/gain, light=v*gain
 if(light<knee)return light
 const top=255-knee
 // The softness must vanish continuously as the gain approaches one.
 const range=top*Math.min(1,(gain-1)*5)
 const shoulder=255-range
 return light<=shoulder?light:shoulder+range*(1-Math.exp((shoulder-light)/range))
}
// Compare candidates against this image's tonal distribution. Preserve
// intentional night shots and bright scenes instead of normalizing every mean.
function preferenceModel(p){
 const model={},context=p.context||[]
 let total=0
 for(const row of Array.isArray(taste?.pairs)?taste.pairs:[]){
  if(row?.features?.length!==p.features.length||context.length!==row.context?.length||!row.delta)continue
  const dist=p.features.reduce((a,x,i)=>a+(x-row.features[i])**2,0)+
    .45*context.reduce((a,x,i)=>a+(x-row.context[i])**2,0)
  const weight=Math.exp(-3*dist)
  if(!(weight>.035))continue
  total+=weight
  for(const k of Object.keys(defaults))if(Number.isFinite(row.delta[k]))
   model[k]=(model[k]||0)+weight*clamp(row.delta[k],-1,1)
 }
 const coeff=Object.entries(model).map(([k,v])=>[k,v/(1.25+total)])
 return {total,score:a=>coeff.reduce((s,[k,v])=>s+v*Math.tanh((a[k]-defaults[k])/13),0)}
}
// Estimate inverse exposure, contrast, saturation and cast from robust tails.
// An independent model learns the smaller adjustments made in real revisions.
function recoveryFeatures(im){
 const hist=Array.from({length:7},()=>new Uint32Array(256))
 let n=0,sum=0,sq=0,color=0,R=0,G=0,B=0,dark=0,bright=0,black=0,white=0
 const d=im.data
 for(let i=0;i<d.length;i+=4){
  if(d[i+3]<100)continue
  const r=d[i],g=d[i+1],b=d[i+2],y=lum(r,g,b),low=Math.min(r,g,b),high=Math.max(r,g,b)
  hist[0][Math.round(y)]++;hist[1][high-low]++;hist[2][low]++;hist[3][high]++
  hist[4][r]++;hist[5][g]++;hist[6][b]++
  n++;sum+=y;sq+=y*y;color+=high-low;R+=r-y;G+=g-y;B+=b-y
  dark+=y<12.75;bright+=y>242.25;black+=low<5.1;white+=high>249.9
 }
 n=Math.max(1,n)
 const q=(k,...levels)=>levels.map(f=>{let v=0;return hist[k].findIndex(x=>(v+=x)>=n*f)/255})
 return [...q(0,.01,.05,.2,.5,.8,.95,.99),Math.sqrt(Math.max(0,sq/n-(sum/n)**2))/255,
  color/n/255,...q(1,.5,.9),...q(2,.01,.1),...q(3,.9,.99),dark/n,bright/n,black/n,white/n,
  R/n/255,G/n/255,B/n/255,...[4,5,6].map(k=>q(k,.05)[0]),...[4,5,6].map(k=>q(k,.95)[0])]
}
function plannedCurves(p,original){
 const f=p.reading
 const [gamma,contrast,sat,cast]=modelPass(recoveryNet,f).map((x,i)=>x/[1.7,3,1.55,13][i])
 const [lo,mid,hi,s,red,blue]=modelPass(revisionModel,original.features)
 const confidence=smooth((p.span-20)/80)
 const slope=smooth((contrast-.04)/.18)*smooth((Math.min(f[11],1-f[14])+.01)/.09)
 const weak=smooth((.165-f[8])/.087)*smooth((p.span-88)/82)*p.mono*(1-slope)
 const color=Math.max(smooth((sat-.085)/.25)*p.mono,weak)
 const corroboration=smooth((Math.sign(gamma)*(f[3]-.5)+.01)/.245)
 const agreement=smooth((Math.sign(gamma)*(-vision.net[0])+.035)/.12)
 const gain=smooth((Math.abs(gamma)-.076)/.246)*(.18+.82*Math.max(corroboration,agreement))*
   (1-.83*p.night)*(1-.72*p.keyLight)*(1-.95*slope)*(1-.86*weak)
 const repair=confidence*Math.max(gain,slope,color*.35,unit((Math.abs(cast)-.028)*26))
 const fade=confidence*clamp(contrast,-.09,.36)*(contrast>0?.18+.92*slope:.15)
 const power=Math.exp(clamp(gamma,-.44,.4)*Math.sqrt(gain)*confidence)
 const c=clamp(sat*(.08+.92*color),-.04,.41)
 const tint=clamp(cast*255,-12,12)*smooth((Math.abs(cast)-.018)/.054)*(1-p.night*.75)
 const make=(strategy,tone,boost,wb,style,fill)=>({
  ...p,strategy,tone,vibrance:p.vibrance*style,gains:p.gains.map(v=>v*style+boost),
  localWeight:clamp(style*1.55+(vision.dim||0),.14,1),separation:(vision.portrait||vision.focus)?.095*fill:0,
  tint:p.tint*style,wb:wb.map((v,i)=>(v+style*p.wb[i])*p.mono),faceLift:p.faceLift*fill,keyFill:p.keyFill*fill
 })
 const neutral=(r,b)=>[-r,(.299*r+.114*b)/.587,-b]
 const estimated=p.tone.map((_,x)=>{
  const t=x/255,offset=mix2(mix2(lo,mid,smooth(2*t)),hi,smooth(2*t-1))
  return x+4*t*(1-t)*clamp(offset,-8,8)*p.signal
 })
 const refined=make('Fine balance',estimated,clamp(s,-.055,.095),neutral(red,blue),.07,.36)
 const rebuild=make('Light recovery',p.tone.map((_,x)=>{
  const v=unit(((x/255-.5)*Math.exp(fade)+.5))
  return mix2(x,255*v**power,.89)
 }),Math.exp(c)-1,neutral(tint*.6,-tint*.6),.12,.9)
 rebuild.corrections={Warmth:Math.round(tint*.5*p.mono),Contrast:Math.round(9*slope*p.flat)}
 // Leave the main color correction visible and editable in the Color panel.
 const boost=clamp(Math.exp(Math.max(c,.04+.21*weak))-.99,.06,.5)*p.mono
 const vivid=make('Color recovery',estimated,0,neutral(red*.5,blue*.5),.085,.56)
 vivid.corrections={Saturation:Math.round(35*boost),Vibrance:Math.round(81*boost)}
 return {refined,rebuild,vivid,repair,gain,slope,color,recovery:[gamma,contrast,sat,cast]}
}
// Confirm the winning direction on a denser sample before accepting it.
// This also catches clipping around small highlights absent from the tiny proxy.
function inspectionSample(im){
 const step=Math.max(1,Math.round(Math.max(im.width,im.height)/120))
 if(step===1)return im
 const out=new ImageData(Math.floor(im.width/step)||1,Math.floor(im.height/step)||1)
 for(let y=0;y<out.height;y++)for(let x=0;x<out.width;x++){
  const i=4*(Math.min(im.height-1,y*step+(step>>1))*im.width+Math.min(im.width-1,x*step+(step>>1)))
  out.data.set(im.data.subarray(i,i+4),4*(y*out.width+x))
 }
 return out
}
function optimize(p,im,style=taste?.autoStyle){
 const bold=style==='bold',subtle=style==='subtle'
 const pref=preferenceModel(p),original=quality(im,im)
 p.preferences=pref.total
 const {refined,rebuild,vivid,repair,gain,slope,color,recovery}=plannedCurves(p,original)
 const [gamma,contrast,sat,temp]=vision.net
 const portrait=vision.portrait,dim=vision.dim||0,room=1-p.night*.83
 const need=Math.max(repair,dim,smooth((148-p.span)/90),smooth((73-p.qs[3])/55)*room*(1-color))
 const flat=smooth((171-p.span)/110)*p.signal
 const seed={...defaults,Intensity:100,
  Exposure:Math.round(gamma*22*room*p.signal),Contrast:Math.round(contrast*19*p.signal),
  Warmth:Math.round(temp*14*p.mono*room),Saturation:Math.round(sat*20*p.mono),
  Shadows:Math.round(unit((67-p.qs[1])/67)*room*(portrait?14:8)*p.signal),
  Highlights:-Math.round(unit((p.qs[5]-186)/64)*12*p.signal)}
 im.cacheable=true
 const tests=[]
 function trial(look,values){
  const a={...defaults,Intensity:100,...look.corrections,...values}
  look.blendBase=a
  const q=quality(finish(im,look,a),im)
  const row={look,a,q}
  tests.push(row)
  return q
 }
 const adaptive={...p,strategy:portrait?'Portrait light':'Scene contrast'}
 const balanced=trial(refined,{}),fixed=trial(rebuild,{}),vibrant=trial(vivid,{})
 const natural=trial(adaptive,{})
 trial(adaptive,seed)
 trial(adaptive,{Intensity:0})
 // Build a per-photo target from the predictions, not a universal midpoint.
 const artistic=clamp(Math.max(flat*(1-slope*.94*smooth((p.span-55)/65)),dim*.88,smooth((81-p.qs[3])/65)*room*(1-gain)*(1-color)*(1-slope),.025),0,1)
 const reserve=clamp(.25+.39*(1-original.merit)+.45*need,.16,1)
 const gentle=trial(refined,{Intensity:Math.round(100*reserve)})
 const aim=k=>mix2(mix2(gentle[k],fixed[k],repair),natural[k],artistic)
 const target={
  mean:aim('mean'),sd:aim('sd'),
  color:mix2(aim('color'),vibrant.color,color*(1-slope*.85)),
  change:aim('change')
 }
 let expressive
 if(bold){
  // Fit split tones to the scene's measured light and hue relationship.
  const [,,sky,green,water,lamps]=vision.counts
  const openness=unit(2*sky+water+green),night=unit(6*lamps+p.night)
  const base=repair>.5?rebuild:refined
  expressive={...base,strategy:portrait?'Portrait depth':night>.4?'Night color':'Color contrast',
   tint:(5+night*6+openness*4)*p.mono*(portrait?.47:1),localWeight:.96,
   keyFill:p.keyFill+.15*dim,separation:portrait||vision.focus?.32:.12,
   corrections:{...base.corrections,Contrast:Math.round(8+6*flat-6*dim),
    Highlights:-Math.round(6+10*night),Shadows:Math.round(9*dim-4*room),
    Vibrance:Math.round((8+13*unit((63-original.color)/47))*p.mono),
    Warmth:Math.round((portrait?3:4-5*clamp(stats.warm/40,-1,1))*p.mono),
    Vignette:Math.round((portrait?10:7)+6*night)}}
  const drama=trial(expressive,{})
  for(const Intensity of [50,70,85])trial(expressive,{Intensity})
  for(const k of ['mean','sd','color','change'])target[k]=mix2(target[k],drama[k],.85)
 }else if(subtle){
  for(const k of ['mean','sd','color','change'])target[k]=mix2(original[k],target[k],.24+.36*need)
  for(const look of [refined,rebuild,vivid,adaptive])trial(look,{Intensity:Math.round(18+18*need)})
 }
 function score({a,q,look}){
  let value=(q.entropy-original.entropy)*.75+clamp(q.texture-original.texture,-1,1)*.09
    -Math.abs(q.mean-target.mean)*.128-Math.abs(q.sd-target.sd)*.121-Math.abs(q.color-target.color)*.083
    -Math.max(0,q.clip-original.clip)*30-Math.max(0,q.crush-original.crush)*34
    -q.shift*(portrait?.068:.021)*(1-repair*.72)
    -.006*(Math.abs(a.Exposure)+Math.abs(a.Saturation)+Math.abs(a.Warmth))
    -Math.max(0,q.change-target.change-1.8)*(.16-.09*need)
  value+=(1.25+2.1*need)*(q.merit-original.merit)+.91*pref.score(effectiveAdjustments({...look,blendBase:a},a))
  value+=p.signal*Math.min(1,q.change/1.25)*(.19+dim*.55)
  value-=(1-need)*.11*Math.max(0,q.change-1.5)*(1-color*.95)
  if(!p.signal)value-=.007*a.Intensity
  if(look===vivid)value+=color*.34
  value-=vision.preserve*.018*q.change
  if(look===rebuild)value+=repair*.22
  if(look===refined)value+=.12*(1-need)
  if(bold&&look===expressive)value+=.94*p.signal
  if(subtle)value-=.14*q.change+.002*a.Intensity
  return value
 }
 for(const look of [refined,rebuild,vivid,adaptive]){
  for(const Intensity of [12,55,80])trial(look,{Intensity})
 }
 function sorted(){return tests.sort((a,b)=>b.score-a.score)}
 for(const row of tests)row.score=score(row)
 const center=sorted()[0]
 const delta={Exposure:4+3*need,Contrast:4+4*flat,Shadows:7+6*dim,Highlights:8,
  Saturation:8*p.mono,Warmth:6*p.mono,Vibrance:12*p.mono}
 // Refine the winner, including paired variations with opposing changes in
 // the highlights and shadows. Reuse its expensive per-pixel basis.
 for(let i=0;i<20;i++){
  const a={...center.a,Intensity:center.a.Intensity||40}
  let j=0
  for(const [k,amount] of Object.entries(delta)){
   const dir=i<14?((i>>1)===j?1-2*(i%2):0):Math.sin((i+1)*(j+1)*2.39996)
   a[k]=limitSetting(k,a[k]+dir*amount);j++
  }
  trial(center.look,a)
  tests.at(-1).score=score(tests.at(-1))
 }
 const ranked=sorted()
 let winner=ranked[0]
 const check=mini&&mini.width===p.w&&mini.height===p.h&&Math.max(p.w,p.h)>100
 if(check){
  const view=inspectionSample(mini),base=quality(view,view)
  const runner=ranked.find(t=>t.look!==winner.look)
  for(const candidate of [winner,runner]){
   candidate.look.blendBase=candidate.a
   const q=quality(finish(view,candidate.look,candidate.a),view)
   const extra=Math.max(0,q.clip-base.clip-.003)*24+Math.max(0,q.crush-base.crush-.002)*35
   candidate.score-=extra+Math.max(0,q.shift-candidate.q.shift-1)*(portrait?.1:.025)
  }
  if(runner.score>winner.score)winner=runner
 }
 p={...winner.look,autoStyle:bold?'bold':subtle?'subtle':'balanced',tried:tests.length,recovery,base:winner.a,blendBase:{...winner.a},
    fitGain:winner.q.merit-original.merit,verified:!!check}
 if(!winner.a.Intensity)p.strategy='Original light'
 for(const key in p.base)p.start.values[key]=limitSetting(key,p.start.values[key]+p.base[key]-(key==='Intensity'?100:0))
 p.result=analyze(finish(im,p,p.start.values))
 p.pal=p.result.pal;p.name='Auto grade'
 return p
}
function limitSetting(key,n){
 return clamp(Math.round(n),['Intensity','Fade','Grain','Vignette'].includes(key)?0:-100,100)
}
// Fit four different treatments of the measured scene. Only adaptive recipes
// enter the Auto strip. Evaluate the actual pixels for clipping and separation.
function interpretations(p,im){
 const portrait=vision.portrait,low=p.dark,flat=p.flat,mono=p.mono,dim=vision.dim||0
 const [,,sky,green,water,lamps]=vision.counts
 const open=unit(2*sky+water+green),night=unit(6*lamps+p.night),warm=clamp(stats.warm/38,-1,1)
 const focus=portrait||vision.focus,base=p.start.values
 const initialGrade=finish(im,p,base),before=quality(initialGrade,im)
 const muted=unit((69-before.color)/52),dynamic=unit((68-before.sd)/37)
 const mood=portrait?'Sculpted light':night>.5?'Night depth':open>.45?'Deep vista':'Rich contrast'
 const plans=[
  [mood,'depth',{Contrast:8+dynamic*13,Shadows:12*low-8+9*dim,Blacks:-7+6*low,
    Highlights:-7-12*night,Clarity:portrait?3:8+6*open,Vignette:10+8*night},.18+.19*dim,6+7*night],
  [portrait?'Face light':dim||low>.48?'Open shadows':'Luminous','lift',
   {Exposure:6+6*low-5*p.keyLight,Shadows:12+14*low,Highlights:-16-8*p.keyLight,
    Whites:3-6*p.keyLight,Vibrance:5*mono},focus?.24:.025,2],
  [mono<.15?'Soft silver':warm>.32?'Cool air':'Warm glow','soft',
   {Exposure:4-4*p.keyLight,Contrast:-12-5*flat,Shadows:8+5*low,Highlights:-9-9*open,
    Warmth:(warm>.32?-13:12)*mono,Saturation:-11*mono,Fade:11+6*night,Clarity:-9},.02,3],
  [mono<.15?'Fine detail':open>.4?'Clear color':night>.5?'City color':'Color pop','color',
   {Warmth:-7*warm*mono,Vibrance:(16+26*muted)*mono,Saturation:6*mono,Clarity:portrait?5:15,
    Contrast:5+7*flat,Blacks:-5,Fade:0},.08+dim*.06,6+5*open],
  [portrait?'Quiet tones':night>.4?'Blue hour':'Cool shade','shade',
   {Warmth:-14*mono,Exposure:-4+4*low,Shadows:3+10*low,Highlights:-13,
    Saturation:-13*mono,Contrast:6,Fade:6,Vignette:9},.14,-4]
 ]
 const rows=[]
 const candidateStrength=mix2(.72,1,unit(base.Intensity/100))
 const [,,q25,q50,q75]=p.qs
 const scaled=(n,a,b)=>smooth((n-a)/Math.max(1,b-a))
 const sourceWidth=Math.max(32,q75-q25)
 for(const [name,direction,params,depth,hue] of plans){
  const key=direction==='lift'?1:direction==='shade'?-1:0
  // Bend around this photo's own median, with monotone bounded slopes.
  const bend=(direction==='depth'?6:direction==='soft'?-5:direction==='color'?3:0)*p.signal
  const tone=p.tone.map((y,i)=>{
   const v=i/255
   return mix2(i,y,candidateStrength)+4*v*(1-v)*p.signal*(bend*(2*scaled(i,q50-sourceWidth*.55,q50+sourceWidth*.55)-1)+key*5)
  })
  for(let i=1;i<256;i++)tone[i]=Math.min(255,Math.max(tone[i-1],tone[i]))
  const look={...p,name,direction,strategy:name,tone,
    localWeight:direction==='soft'?.25:.92,tint:hue*mono*(portrait?.48:1),
    keyFill:p.keyFill+(direction==='lift'?.31:.07)*(focus?1:.42),separation:depth,
    gains:p.gains.map((g,i)=>g+(direction==='color'?mono*(.06+.095*Math.cos((i-7)*Math.PI/6)*open):0))}
  let winner
  for(const amount of [.66,1,1.27]){
   const values={...base,Intensity:100}
   for(const k in params)values[k]=limitSetting(k,base[k]+amount*params[k])
   look.blendBase=values
   const image=finish(im,look,values),q=quality(image,initialGrade)
   const score=.95*(q.merit-before.merit)+.045*Math.min(11,q.change)
    -.19*Math.abs(amount-1)-Math.max(0,q.clip-before.clip)*32-Math.max(0,q.crush-before.crush)*36
    -Math.max(0,q.shift-6)*(portrait?.1:.02)-.055*Math.max(0,q.change-16)
    +.018*Math.max(-5,Math.min(5,q.separation-before.separation))
   if(!winner||score>winner.score)winner={score,values,image}
  }
  look.start={values:winner.values,total:p.start.total}
  look.blendBase={...winner.values}
  look.result=analyze(winner.image);look.pal=look.result.pal
  rows.push({...winner,look})
 }
 const chosen=[],frames=[initialGrade]
 // Prefer variety among safe candidates, even for a nearly monochrome source.
 while(chosen.length<4){
  let best,index,value=-Infinity
  for(const [i,row] of rows.entries()){
   let distance=Infinity
   for(const frame of frames){
    let diff=0
    for(let j=0;j<frame.data.length;j+=16)for(let c=0;c<3;c++)diff+=Math.abs(row.image.data[j+c]-frame.data[j+c])
    distance=Math.min(distance,diff*16/(3*frame.data.length))
   }
   const score=row.score+.065*Math.min(13,distance)
   if(score>value){best=row;index=i;value=score}
  }
  chosen.push(best.look);frames.push(best.image);rows.splice(index,1)
 }
 return chosen
}
