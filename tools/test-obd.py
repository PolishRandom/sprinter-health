"""Host smoke test using the real PID, allowlist and aggregation code."""
import subprocess as sp, socket, time, tempfile, pathlib, json, urllib.request
from contextlib import ExitStack
root=pathlib.Path(__file__).resolve().parents[1]
src=root/'firmware/obd_logger'
o=(src/'obd.h').read_text()
b=(src/'base.h').read_text()
def part(s,a,z): return s[s.index(a):s.index(z,s.index(a))]
code=r"""
#include "readings.h"
#include <iostream>
#include <string>
#include <cassert>
#include <algorithm>
using namespace std;
struct String: string {
 using string::string;
 using string::operator+=;
 String(string v):string(v){}
 String(unsigned v):string(to_string(v)){}
 String(int v):string(to_string(v)){}
 String(float v,int n){char b[50];snprintf(b,sizeof b,"%.*f",n,v);assign(b);}
 bool startsWith(string x)const{return find(x)==0;}
 int indexOf(string x)const{return (int)find(x);}
 String substring(int i,int j)const{return substr(i,j-i);}
 void operator+=(unsigned x){append(to_string(x));}
};
uint32_t bootId=17;
uint32_t millis(){return 15000;}
uint32_t nowEpoch(){return 0;}
void qPush(String r){cout<<r<<endl;}
String elm(String cmd){string v;cin>>v;return v;}
bool elmFailed(String s){return s=="NODATA";}
"""
code+=next(l for l in b.splitlines() if l.startswith('#define FW_VERSION'))+'\n'
code+=part(b,'String rowStart','String jsonEsc')
code+=part(o,'bool elmAllowed','String elm(')+part(o,'int pidBytes','bool readSupported')+part(o,'void emitMinuteRow','float readVolt')
code+="""
int main(){
 assert(!elmAllowed("04") && !elmAllowed("08") && !elmAllowed("010C\\r04") && elmAllowed("010C") && elmAllowed("03"));
 assert(windowMs(59999)==15000 && windowMs(60000)==60000);
 for(auto &x:supported)x=true;
 tripNumber=1;
 assert(queryPid(0)); emitMinuteRow(14,0,0);
 queryPid(0);queryPid(0);queryPid(5);queryPid(9);
 emitMinuteRow(14,0,0); emitMinuteRow(14,0,0);
}
"""
with tempfile.TemporaryDirectory() as td, ExitStack() as stack:
 exe=td+'/test'
 sp.run(['g++','-std=c++17','-I',str(src),'-x','c++','-','-o',exe],input=code,text=True,check=True)
 for name,args in [('fake-elm.py',[]),('mock-receiver.py',['18190'])]:
  p=sp.Popen(['python3',str(root/'tools'/name),'127.0.0.1',*args],cwd=td)
  stack.callback(p.wait); stack.callback(p.terminate)
 time.sleep(.5)
 with socket.create_connection(('127.0.0.1',35000),timeout=2) as s:
  s.sendall(b'010C\r')
  data=b''
  while not data.endswith(b'>'):
   chunk=s.recv(512)
   assert chunk
   data+=chunk
 reply=data.decode().replace(' ','').split('\r')[1]
 rows=[json.loads(r) for r in sp.check_output([exe],input=reply+' 410C0D20 410C0D70 410B96 413364',text=True).splitlines()]
 assert len(rows)==2 and 1500<=rows[0]['rpm']<=2660 and 'boost_kpa' not in rows[0]
 r=rows[1]
 assert r['rpm_min']==840 and r['rpm_max']==860 and r['rpm_sd']==10 and r['rpm_n']==2 and r['boost_kpa']==50
 assert rows[0]['row_id']!=r['row_id'] and r['trip_id']==rows[0]['trip_id']
 body=json.dumps(dict(rows=rows,token='benchtest')).encode()
 with urllib.request.urlopen('http://127.0.0.1:18190/',body,timeout=3) as res:
  assert json.load(res)==dict(ok=True,n=2)
 print('PASS',r)
