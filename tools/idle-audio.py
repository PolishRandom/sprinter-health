"""Run with Python, NumPy and FFmpeg. Use a private output directory.
Example: python3 tools/idle-audio.py recording.mp4 results.csv
Assumes a four-cylinder four-stroke idle. Overlapping windows are correlated.
"""
import numpy as np,subprocess,sys,csv,json
x=np.frombuffer(subprocess.check_output(['ffmpeg','-loglevel','error','-i',sys.argv[1],'-vn','-ac','1','-ar','44100','-f','f32le','-']),'<f').astype(float)
db=lambda p:round(10*np.log10(max(p,1e-14)),2)
rows=[]
for j in range(0,int(len(x)/44100)-1):
 y=x[44100*j:44100*(j+2)]
 env=np.abs(y.reshape(-1,21)).mean(1)
 p=abs(np.fft.rfft((env-env.mean())*np.hanning(len(env)),32768))**2
 f=np.fft.rfftfreq(32768,1/2100)
 def peak(a,b):
  i=np.where((f>=a)&(f<=b))[0];return i[np.argmax(p[i])]
 i=peak(20,40);u=peak(10,140);hz=f[i]
 sn=db(p[i]/np.median(p[(f>=10)&(f<=140)]))
 power=abs(np.fft.rfft(y*np.hanning(len(y))))**2
 row=dict(start_s=j,end_s=j+2,rms_dbfs=db(np.mean(y*y)),overs=int(sum(abs(y)>=1)),dominant_env_hz=round(f[u],2),pulse_hz=round(hz,2),contrast_db=sn,accepted=bool(i==u and sn>=12),rpm_if_firing=round(30*hz,1) if i==u and sn>=12 else None)
 for a,b in [(20,200),(200,1000),(1000,4000),(4000,10000)]:
  row['pct_'+str(a)+'_'+str(b)]=round(100*sum(power[a*2:b*2])/sum(power[40:20000]),2)
 rows.append(row)
if not rows: raise SystemExit('Need at least two seconds of audio')
with open(sys.argv[2],'x') as out:
 w=csv.DictWriter(out,fieldnames=rows[0]);w.writeheader();w.writerows(rows)

for k in list(rows[0])[2:]:
 if k=="accepted":continue
 v=[r[k] for r in rows if r['accepted'] or k in ['overs','rms_dbfs']]
 if v: print(k,len(v),np.percentile(v,[0,50,100]))
print('excluded',[r['start_s'] for r in rows if not r['accepted']])
print(len(x),sum(abs(x)>=1))
