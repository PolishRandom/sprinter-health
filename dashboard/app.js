const $=id=>document.getElementById(id), num=Number.isFinite
const names={coolant:['Coolant','°C'],rpm:['RPM','rpm'],kmh:['Speed','km/h'],load:['Load','%'],intake_air:['Intake','°C'],ambient:['Ambient','°C'],boost_kpa:['Boost','kPa'],maf_gs:['Airflow','g/s'],volt:['Battery','V'],ecu_volt:['ECU','V'],dtc_count:['Codes',''],rpm_sd:['RPM spread','rpm']}
function csv(s){
 let lines=[],r=[],f='',q=false
 for(let i=0;i<=s.length;i++){
  let c=s[i]??'\n'
  if(c=='"'){if(q&&s[i+1]=='"'){f+='"';i++}else q=!q}
  else if(!q&&(c==','||c=='\n')){r.push(f.trim());f='';if(c=='\n'){if(r.some(Boolean))lines.push(r);r=[]}}
  else f+=c
 }
 const h=lines.shift()||[]
 if(q||!['time','state','volt','rpm'].every(k=>h.includes(k)))throw Error('Choose a comma-separated export of the OBD tab with column headers.')
 const seen=new Set(),out=[]
 for(const row of lines){
  const v=k=>row[h.indexOf(k)]||'',id=v('device')+'|'+v('row_id')
  if(v('row_id')&&seen.has(id))continue
  seen.add(id)
  const x={state:v('state'),trip_id:v('trip_id'),time:v('time')}
  for(const k of [...Object.keys(names),'run_s','map_kpa','baro_kpa','kmh_max','mil','rpm_n','rpm_min','rpm_max']){
   let n=Number(v(k).replace(',','.'))
   if(v(k)&&num(n))x[k]=n
  }
  if(['on','off'].includes(x.state)&&(num(x.volt)||num(x.rpm)))out.push(x)
 }
 if(!out.length)throw Error('No usable OBD rows found.')
 return out
}
function date(x){if(x.example)return '+'+x.run_s+' s';return num(x.time)?new Date(Math.round((x.time-25569)*86400)*1000).toISOString().slice(0,19).replace('T',' '):x.time||'Undated'}
const vals=(a,k)=>a.map(x=>x[k]).filter(num),fmt=n=>num(n)?String(+n.toFixed(2)):'—',span=a=>a.length?[...new Set([Math.min(...a),Math.max(...a)])].map(fmt).join('–'):'—'
let groups,rows,key,data,coords
function load(a,original){
 groups=[];let last,off=[]
 for(let x of a){
  if(x.state=='off'){off.push(x);last=null;continue}
  if(!last||last.trip_id!==x.trip_id||x.run_s<last.run_s)groups.unshift([])
  if(!num(x.boost_kpa)&&num(x.map_kpa)&&num(x.baro_kpa))x.boost_kpa=+(x.map_kpa-x.baro_kpa).toFixed(2)
  groups[0].push(x);last=x
 }
 if(off.length)groups.push(off)
 $('source').textContent=(original?'Public example':'Imported CSV')+' · '+a.length+' readings'
 $('stamp').textContent='Last row · '+date(a.at(-1))
 $('session').replaceChildren(...groups.map((g,i)=>new Option(g[0].state=='off'?'Parked battery · '+g.length+' readings':'Session '+(groups.length-i-(off.length?1:0))+' · '+date(g[0]),i)))
 const table=$('comparison')
 table.replaceChildren()
 groups.forEach((g,i)=>{
  if(g[0].state!=='on')return
  const stats=summarize(g),tr=table.insertRow(),button=document.createElement('button')
  button.textContent=date(g[0])
  button.onclick=()=>{$('session').value=i;render()}
  tr.insertCell().append(button)
  for(const x of [span(stats.v('rpm')),fmt(stats.spread),span(stats.pairs),span(stats.v('maf_gs'))])tr.insertCell().textContent=x
 })
 render()
}
function render(){
 rows=groups[+$('session').value];let parked=rows[0].state=='off',v=k=>vals(rows,k),end=k=>v(k).at(-1)
 let cards=parked?['volt']:['coolant','rpm',v('volt').length?'volt':'load','dtc_count']
 $('cards').innerHTML=cards.map(k=>'<article><small>'+names[k][0]+' · last</small><b>'+fmt(end(k))+' <span>'+names[k][1]+'</span></b><small>'+(v(k).length?'Range '+span(v(k)):'Unavailable')+'</small></article>').join('')
 $('cards').style.gridTemplateColumns=parked?'1fr':''
 const ks=Object.keys(names).filter(k=>v(k).length)
 $('tabs').replaceChildren(...ks.map(k=>{const b=document.createElement('button');b.textContent=names[k][0];b.onclick=()=>choose(k);return b}))
 let deltas=rows.filter(x=>num(x.intake_air)&&num(x.ambient)).map(x=>x.intake_air-x.ambient)
 const line=(t,s)=>'<div class="line"><strong>'+t+'</strong><p>'+s+'</p></div>'
 $('notes').innerHTML=parked?line('Parked voltage',span(v('volt'))+' V at the scanner. Compare readings taken after similar rest periods. Voltage alone cannot establish battery health.')+line('Time coverage',rows.filter(x=>!x.time).length+' undated readings. The chart follows row order.') :
 (deltas.length&&Math.max(...deltas)>=40?'<div class="note"><strong>Check intake temperature</strong><p>Intake minus ambient ranged from '+span(deltas)+' °C. Compare with a second reader after an overnight cooldown before drawing conclusions.</p></div>':'')+
 line('Driving conditions',rows[0].example?'Stationary example. Boost under load cannot be assessed.':v('kmh_max').some(n=>n>0)||v('kmh').some(n=>n>0)?'Movement recorded. Compare similar speeds and loads across sessions.':v('kmh_max').length?'No movement recorded. This session cannot test boost under load.':'No peak speed data available.')+
 line('Fault status','Last reported code count: '+fmt(end('dtc_count'))+'. Warning lamp: '+({0:'off',1:'on'}[end('mil')]||'unknown')+'.')
 $('tableTitle').textContent='Measurements · '+rows.length
 $('table').innerHTML='<thead><tr><th>Recorded</th>'+ks.map(k=>'<th>'+names[k].join(' ')+'</th>').join('')+'</tr></thead><tbody></tbody>'
 const body=$('table').tBodies[0]
 for(const x of rows){let r=body.insertRow();for(let val of [date(x),...ks.map(k=>fmt(x[k]))])r.insertCell().textContent=val}
 choose(ks[0])
}
function choose(k){
 key=k;data=rows.filter(x=>num(x[k]));let [label,unit]=names[k]
 $('title').textContent=label+' trend'
 $('summary').textContent=fmt(data[0][k])+' → '+fmt(data.at(-1)[k])+' '+unit+' · '+data.length+' readings'
 for(let b of $('tabs').children)b.setAttribute('aria-pressed',String(b.textContent==label))
 $('scrub').max=data.length-1;$('scrub').value=data.length-1;draw()
}
function draw(){
 const plot=$('plot'),w=plot.clientWidth,h=230,a=vals(data,key),pad=Math.max((Math.max(...a)-Math.min(...a))*.15,.1),lo=Math.min(...a)-pad,hi=Math.max(...a)+pad
 const runtime=data.every((r,i)=>num(r.run_s)&&(!i||r.run_s>data[i-1].run_s))
 const t=data.map((r,i)=>runtime?r.run_s-data[0].run_s:i),X=i=>52+(w-68)*t[i]/(t.at(-1)||1),Y=n=>187-168*(n-lo)/(hi-lo)
 coords=a.map((n,i)=>[X(i),Y(n)])
 let path='M'+coords.map(p=>p.join(',')).join(' L')
 let s='<defs><linearGradient id="wash" x2="0" y2="1"><stop stop-color="#35b69c" stop-opacity=".28"/><stop offset="1" stop-color="#35b69c" stop-opacity=".02"/></linearGradient></defs>'
 for(let i=0;i<=4;i++){let n=lo+(hi-lo)*i/4,y=Y(n);s+='<path stroke="#dde7e6" d="M52 '+y+'H'+(w-16)+'"/><text x="45" y="'+(y+4)+'" text-anchor="end">'+fmt(n)+'</text>'}
 s+='<path fill="url(#wash)" d="'+path+' V187 H52Z"/><path fill="none" stroke="#068275" stroke-width="3" stroke-linejoin="round" d="'+path+'"/>'
 if(a.length<60)for(const [x,y] of coords)s+='<circle cx="'+x+'" cy="'+y+'" r="3.5" fill="#087568"/>'
 s+='<text x="52" y="215">'+(runtime?'0 s':'Row 1')+'</text><text x="'+(w-16)+'" text-anchor="end" y="215">'+(runtime?'+'+t.at(-1)+' s':'Row '+a.length)+'</text><g id="mark"></g>'
 plot.innerHTML=s;plot.setAttribute('aria-label',$('title').textContent+' '+$('summary').textContent);mark()
}
function mark(){
 let i=+$('scrub').value,[x,y]=coords[i]
 $('mark').innerHTML='<path stroke="#168b7e" stroke-dasharray="4 4" d="M'+x+' 10V188"/><circle fill="#10695f" stroke="white" stroke-width="2" r="6" cx="'+x+'" cy="'+y+'"/>'
 $('point').textContent=date(data[i])+' · '+fmt(data[i][key])+' '+names[key][1]
}
$('plot').onclick=e=>{let x=e.clientX-$('plot').getBoundingClientRect().left;$('scrub').value=coords.reduce((best,p,i)=>Math.abs(p[0]-x)<Math.abs(coords[best][0]-x)?i:best,0);mark()}
$('scrub').oninput=mark;$('session').onchange=render;window.onresize=draw
$('open').onclick=()=>$('modal').showModal();$('close').onclick=()=>$('modal').close()
$('reset').onclick=()=>{load(sample,true);$('modal').close()}
$('file').onchange=async e=>{try{let f=e.target.files[0];if(!f)return;if(f.size>3000000)throw Error('Please use an export under 3 MB.');let a=csv(await f.text());if(a.length>10000)throw Error('Please select up to 10,000 rows.');load(a,false);$('err').textContent='';$('modal').close()}catch(err){$('err').textContent=err.message}finally{e.target.value=''}}
load(sample,true)

function summarize(g){
 const v=k=>g.map(x=>x[k]).filter(Number.isFinite)
 const pairs=g.filter(x=>num(x.intake_air)&&num(x.ambient)).map(x=>+(x.intake_air-x.ambient).toFixed(2))
 const detailed=g.filter(x=>x.rpm_n>0&&num(x.rpm)&&num(x.rpm_sd))
 let count=detailed.reduce((s,x)=>s+x.rpm_n,0)
 let mean=detailed.reduce((s,x)=>s+x.rpm*x.rpm_n,0)/count
 let spread=Math.sqrt(detailed.reduce((s,x)=>s+x.rpm_n*(x.rpm_sd**2+(x.rpm-mean)**2),0)/count)
 const motion=v('kmh_max').some(x=>x>0)||v('kmh').some(x=>x>0)
 const still=!motion&&v('kmh_max').length===g.length&&v('kmh_max').every(x=>x===0)
 return {g,v,pairs,count,mean,spread,motion,still}
}
