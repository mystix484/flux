const {sin,cos,PI,random}=Math
const $=id=>document.getElementById(id)
const rules=()=>({drop:+$('drop').value,spend:+$('spend').value,burn:+$('burn').value})
// Synthetic market caps in SOL. No network, wallets or token instructions.
// One synthetic market. The visible window moves independently of lifetime totals.
const windowSize=550
function stream(r){
 const state={r,path:[],events:[],step:-1,high:0,pending:false,bought:0,burned:0,count:0}
 for(let i=0;i<=windowSize;i++)advance(state)
 return state
}
function marketSample(i){
 const n=Math.floor(i/200),t=i%200
 const high=cycle=>130+46*Math.sqrt(cycle+1)
 const peak=high(n),target=high(n+1)
 const bottom=peak*(n%3===1?.058:.22+.12*sin(n*5.7+1))
 const lowAt=84+Math.round(13*sin(n*2.47))
 const knots=[[0,peak],[22,peak*.93],[lowAt-22,peak*.53],[lowAt,bottom],[lowAt+26,peak*(.55+.12*cos(n*3))],[lowAt+46,peak*.38],[171,peak*.83],[200,target]]
 let k=0
 while(t>knots[k+1][0])k++
 const [a,v]=knots[k],[b,u]=knots[k+1],z=(t-a)/(b-a)
 const noise=sin(i*.81)*.006+sin(i*.37)*.016+cos(i*2.4)*.003
 return v+(u-v)*(1-cos(z*PI))/2+peak*noise*sin(z*PI)
}
function advance(s){
 const i=++s.step,cap=marketSample(i),r=s.r
 let type,amount
 if(s.pending&&cap>s.high){
  type='Burn';s.pending=false
  amount=Math.floor((s.bought-s.burned)*r.burn/100)
  s.burned+=amount
 }else if(!s.pending&&cap<=s.high*(100-r.drop)/100){
  type='Buyback';s.pending=true
  amount=Math.floor(1e9*(r.spend/100)/cap)
  s.bought+=amount
 }
 s.high=Math.max(s.high,cap)
 s.path.push(cap)
 if(s.path.length>windowSize+1)s.path.shift()
 if(type){s.count++;s.events.push({i,type,amount,cap})}
 while(s.events.length&&s.events[0].i<i-windowSize){
  const ev=s.events.shift()
  if(ev.pin){
   if($('eventInfo').textContent===ev.pin.getAttribute('aria-label'))$('eventInfo').textContent=''
   ev.pin.remove()
  }
 }
}
const plot=$('plot'),fmt=new Intl.NumberFormat('en-US',{notation:'compact',maximumSignificantDigits:3})
const calmChart=matchMedia('(prefers-reduced-motion: reduce)')
let data,playing=!calmChart.matches,inView=false,frameId,lastTime,fraction=0,ceiling=0
function makePin(ev){
 const pin=document.createElement('button')
 pin.className='pin '+(ev.type==='Burn'?'fire':'buy')
 pin.type='button'
 const note=ev.type+' · '+ev.amount.toLocaleString('en-US')+' tokens at '+ev.cap.toFixed(2)+' SOL market cap'
 pin.setAttribute('aria-label',note)
 const label=document.createElement('span');label.textContent=ev.type
 pin.append(label);plot.append(pin);ev.pin=pin
 const show=()=>{$('eventInfo').textContent=note}
 const hide=()=>{if($('eventInfo').textContent===note)$('eventInfo').textContent=''}
 pin.onfocus=pin.onpointerenter=pin.onclick=show
 pin.onblur=pin.onpointerleave=hide
}
function drawChart(){
 if(!data)return
 const w=plot.clientWidth,h=plot.clientHeight
 if(!w||!h)return
 const {step,path,events,bought,burned,count}=data
 const right=w-(w<500?24:34),delta=right/windowSize
 const x=i=>(i-fraction)*delta,y=v=>h-14-v*(h-62)/ceiling
 const tip=path.at(-1)+(marketSample(step+1)-path.at(-1))*fraction
 const points=path.map((cap,i)=>x(i).toFixed(1)+','+y(cap).toFixed(1)).join(' ')+' '+right+','+y(tip)
 $('trace').setAttribute('points',points)
 $('area').setAttribute('points','0,'+h+' '+points+' '+right+','+h)
 $('tipPoint').setAttribute('transform','translate('+right+' '+y(tip)+')')
 for(const ev of events){
  if(!ev.pin)makePin(ev)
  const pos=x(windowSize-step+ev.i),top=y(ev.cap)
  ev.pin.classList.toggle('underPoint',ev.type==='Buyback'&&top<h*.43)
  ev.pin.style.left=pos+'px';ev.pin.style.top=top+'px'
  ev.pin.style.setProperty('--stem',h-top+'px')
  ev.pin.style.setProperty('--adjust',Math.max(30-pos,Math.min(w-30-pos,0))+'px')
  ev.pin.style.opacity=Math.min(1,Math.max(0,pos/32))
 }
 const totals=[count,bought,burned,bought-burned]
 ;['actionsCount','boughtCount','burnedCount','heldCount'].forEach((id,k)=>{
  const label=fmt.format(totals[k])
  if($(id).textContent!==label){$(id).textContent=label;$(id).title=totals[k].toLocaleString('en-US')}
 })
}
function tickChart(now){
 if(!playing||!inView||document.hidden)return
 if(!lastTime)lastTime=now
 if(now-lastTime>=24){
  const dt=Math.min(now-lastTime,120);lastTime=now
  fraction+=dt/30
  while(fraction>=1){advance(data);fraction--}
  ceiling+=(data.high-ceiling)*(1-Math.exp(-dt/320))
  drawChart()
 }
 frameId=requestAnimationFrame(tickChart)
}
function schedule(){
 cancelAnimationFrame(frameId);lastTime=0
 $('play').textContent=playing?'Pause':'Resume'
 if(inView&&playing&&!document.hidden)frameId=requestAnimationFrame(tickChart)
}
$('play').onclick=()=>{playing=!playing;schedule()}
calmChart.addEventListener('change',()=>{playing=!calmChart.matches;schedule()})
document.addEventListener('visibilitychange',schedule)
new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;schedule()}).observe(plot)
new ResizeObserver(drawChart).observe(plot)

function render(update=false){
 const r=rules()
 for(const key in r){const el=$(key);$(key+'Out').value=r[key]+'%';el.style.setProperty('--fill',(el.value-el.min)/(el.max-el.min)*100+'%')}
 $('rule').textContent=$('summary').textContent='At a '+r.drop+'% drop from the high, buy with '+r.spend+'% of creator fees. At the next new high, burn '+r.burn+'% of the reserve.'
 if(!data||update){
  plot.querySelectorAll('.pin').forEach(pin=>pin.remove())
  $('eventInfo').textContent=''
  data=stream(r);fraction=0;ceiling=data.high;drawChart();schedule()
 }
}
for(const id in rules()){
 $(id).oninput=()=>render(true)

}

const studio=$('studio'),form=$('draftForm'),key='flux-draft-v1'
let logo='',loading=false
function identity(){
 $('initial').textContent=$('nameInput').value.trim().slice(0,1).toUpperCase()||'+'
 $('initial').hidden=!!logo
 $('image').hidden=$('removeLogo').hidden=!logo
 if(logo)$('image').src=logo
 else $('image').removeAttribute('src')
}
function editDetails(){
 studio.scrollTop=0
 $('review').hidden=true;form.hidden=false;$('studioTitle').textContent='Coin details'
}
$('backEdit').onclick=editDetails
$('reviewCoin').onclick=()=>{
 if(loading)return
 if(!form.checkValidity())form.querySelector('details').open=true
 if(!form.reportValidity()||loading)return
 const info=draft()
 if(new TextEncoder().encode(info.name).length>32){$('notice').textContent='Coin name must fit in 32 UTF-8 bytes.';return}
 if(info.twitter&&!$('twitter').validity.valid||info.website&&!$('website').validity.valid)return
 $('reviewName').textContent=info.name+' · '+String.fromCharCode(36)+info.ticker
 $('reviewLogo').hidden=!logo
 if(logo)$('reviewLogo').src=logo
 $('reviewRules').textContent=$('summary').textContent
 $('studioTitle').textContent='Review your coin'
 form.hidden=true;$('review').hidden=false;$('launchAction').focus();studio.scrollTop=0
}
function openBuilder(){
 editDetails()
 $('notice').textContent=''
 identity();render();studio.showModal();studio.scrollTop=0
}
document.querySelectorAll('[data-build]').forEach(btn=>btn.onclick=openBuilder)
$('closeStudio').onclick=()=>studio.close()
$('nameInput').oninput=identity
$('edit').onclick=()=>{
 studio.close();$('continue').textContent='Return to coin details';$('stats').scrollIntoView()
}
$('removeLogo').onclick=()=>{logo='';$('logo').value='';identity()}
$('logo').onchange=async()=>{
 const file=$('logo').files[0]
 if(!file)return
 $('logo').value=''
 if(file.size>2097152||!['image/png','image/jpeg','image/webp'].includes(file.type)){
  $('notice').textContent='Choose a PNG, JPEG or WebP up to 2 MB.';return
 }
 loading=true;setDraftBusy(true);$('notice').textContent='Preparing logo…'
 try{
  const bitmap=await createImageBitmap(file)
  const c=document.createElement('canvas'),side=Math.min(bitmap.width,bitmap.height)
  c.width=c.height=512
  c.getContext('2d').drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,512,512)
  bitmap.close()
  let encoded
  for(const quality of [.91,.8,.66,.5,.35]){
   encoded=c.toDataURL('image/webp',quality)
   if(encoded.length<130000)break
  }
  if(encoded.length>130000)throw Error('Image too complex')
  logo=encoded;identity();$('notice').textContent='Square logo preview ready.'
 }catch{$('notice').textContent='Could not read that image.'}finally{loading=false;setDraftBusy(false)}
}
function draft(){
 return {name:$('nameInput').value.trim(),ticker:$('ticker').value.toUpperCase(),logo,description:$('description').value.trim(),twitter:$('twitter').value.trim(),website:$('website').value.trim(),percentages:rules(),mode:'draft'}
}
form.onsubmit=e=>{
 e.preventDefault()
 if(loading)return
 if(new TextEncoder().encode(draft().name).length>32){$('notice').textContent='Use up to 32 UTF-8 bytes for the name.';return}
 try{
  localStorage.setItem(key,JSON.stringify(draft()))
  $('notice').textContent='Draft saved on this device.';showNotice()
  $('continue').textContent='Return to coin details'
  $('headerCreate').textContent='Edit draft'
 }catch{$('notice').textContent='Browser storage unavailable. Export your draft instead.'}
}
$('exportDraft').onclick=()=>{
 if(!form.reportValidity()||loading)return
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(draft(),null,2)],{type:'application/json'}))
 link.download=draft().ticker+'-flux.json';link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
try{
 const saved=JSON.parse(localStorage.getItem(key))
 if(saved){
  for(const field of ['description','twitter','website'])$(field).value=saved[field]||''; $('nameInput').value=saved.name;$('ticker').value=saved.ticker
  if(/^data:image\/(png|webp);base64,/.test(saved.logo))logo=saved.logo
  for(const field of Object.keys(rules()))$(field).value=saved.percentages[field]
  $('headerCreate').textContent='Edit draft';$('continue').textContent='Return to coin details'
 }
}catch{}
render()

// Layered water surfaces. Vertices travel with the swell, light follows the normals.
const canvas=$('tide'),birds=$('flock'),air=birds.getContext('2d')
const motionPref=matchMedia('(prefers-reduced-motion: reduce)')
function water(){
 const gl=canvas.getContext('webgl',{antialias:true,alpha:true})
 if(!gl)throw Error('No WebGL')
 const prog=gl.createProgram()
 function compile(kind,source){
  const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(prog,shader)
 }
 compile(gl.VERTEX_SHADER,`
 precision highp float;
 attribute vec2 uv;
 uniform float t,layer,phone;
 uniform vec2 lean;
 varying vec3 normal;
 varying vec2 q;
 varying float k;
 float hill(float x,float center,float w){float f=(x-center)/w;return exp(-f*f);}
 vec3 pos(vec2 v){
  float x=v.x,d=v.y,f=layer;
  float a=t*.62+f*1.74;
  float phase=x*8.2+sin(x*4.+a)*1.6+d*2.4;
  float center=.826+.053*sin(a*.64)+lean.x*.04-.041*f;
  float peak=hill(x,center-.1*d,.208+.045*f);
  float wave=.034*sin(phase+a)+.032*cos(8.*x-a*1.23);
  float depth=.88+.084*f+.36*d;
  float crest=(.505-.094*f+.086*cos(a*.71)+lean.y*.035)*peak;
  float y=depth-crest+wave-.063*sin(x*11.+a+d*5.)*d;
  y+=.088*peak*sin(d*8.+a*.92+x*8.)*(1.-d*.4);
  y+=.014*sin(phase*2.4+d*14.-t*.9)*(.38+peak);
  y+=.007*cos(phase*3.4-d*18.+a);
  y=mix(y,1.19,smoothstep(.73,1.,d));
  y=mix(y,.51+.54*y-.038*f,phone);
  x+=peak*.082*sin(phase*.8+d*4.-a)*cos(3.5*d);
  return vec3(x,y,d);
 }
 void main(){
  vec3 p=pos(uv);
  normal=normalize(cross(pos(uv+vec2(.001,0.))-p,pos(uv+vec2(0.,.001))-p));
  q=uv;k=layer;
  gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,.7-.36*layer-.26*uv.y,1.);
 }`)
 compile(gl.FRAGMENT_SHADER,`
 precision highp float;
 uniform float t;
 varying vec3 normal;
 varying vec2 q;
 varying float k;
 float gloss(float a,float b,float w){return exp(-abs(a-b)*w);}
 void main(){
  vec3 n=normalize(normal);
  float x=q.x,d=q.y;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float thread=d*340.+sin(x*17.+t+sin(d*12.))*2.;
  float l=n.z*.85+n.x*.22+.13*cos(x*11.-d*8.+t*.63)+.09*sin(d*9.+x*10.-t);
  float ref=l+.021*sin(thread)+.011*sin(thread*3.7);
  vec3 navy=vec3(.004,.032,.34);
  vec3 glass=vec3(.0,.195,.99);
  vec3 pale=vec3(.65,.855,1.);
  vec3 c=mix(navy,glass,smoothstep(-.12,.52,ref));
  c=mix(c,pale,.72*smoothstep(.38,.77,ref));
  c+=vec3(.38,.46,.5)*gloss(ref,.77,18.);
  c+=vec3(.22,.34,.43)*gloss(ref,.31,45.);
  c+=vec3(.23,.36,.45)*gloss(l,-.19,13.);
  c+=.07*sin(thread)*gloss(l,.55,3.);
  c+=.13*pow(max(0.,cos(d*125.+t+sin(x*16.))),20.);
  c=mix(c,vec3(.84,.96,1.),.76*exp(-d*19.));
  c+=vec3(.5,.64,.64)*exp(-d*170.);
  c=mix(c,vec3(.65,.83,1.),max(0.,.29-.23*k));
  c*=1.-k*.094;
  c=mix(c,vec3(.012,.049,.18),.5*smoothstep(.4,1.,d));
  gl_FragColor=vec4(c+.044*(grain-.5),1.);
 }`)
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
 gl.useProgram(prog)
 const mesh=[]
 for(let j=0;j<96;j++){
  const d=j/96
  for(let i=0;i<=230;i++){
   const x=(j%2?230-i:i)/200-.075
   mesh.push(x,d,x,d+1/96)
  }
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.STATIC_DRAW)
 const attr=gl.getAttribLocation(prog,'uv');gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0)
 gl.enable(gl.DEPTH_TEST)
 const u=key=>gl.getUniformLocation(prog,key),time=u('t'),level=u('layer'),phone=u('phone'),lean=u('lean')
 return (t,small,x,y)=>{
  gl.viewport(0,0,canvas.width,canvas.height)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.uniform1f(time,t);gl.uniform2f(lean,x,y);gl.uniform1f(phone,small?1:0)
  for(let i=0;i<4;i++){
   gl.uniform1f(level,i);gl.drawArrays(gl.TRIANGLE_STRIP,0,mesh.length/2)
  }
 }
}
function sky(){
 let sea
 try{sea=water()}catch{canvas.classList.add('still')}
 const flock=Array.from({length:188},()=>[random(),random()+random()+random()-1.5,random(),random()])
 let tx=0,ty=0,x=0,y=0,frame,last=0,visible=true
 window.addEventListener('pointermove',e=>{tx=e.clientX/innerWidth-.5;ty=e.clientY/innerHeight-.5},{passive:true})
 function draw(ms){
  if(!visible||document.hidden)return
  const calm=motionPref.matches
  if(!calm)frame=requestAnimationFrame(draw)
  if(!calm&&ms-last<30)return
  last=ms
  const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(1.6,devicePixelRatio),small=w<761
  for(const el of [canvas,birds])if(el.width!==Math.round(w*r)||el.height!==Math.round(h*r)){el.width=Math.round(w*r);el.height=Math.round(h*r)}
  const t=calm?1:ms*.00067+scrollY/h*1.5
  x+=((calm?0:tx)-x)*.06;y+=((calm?0:ty)-y)*.06
  sea?.(t,small,x,y)
  air.setTransform(r,0,0,r,0,0);air.clearRect(0,0,w,h)
  air.fillStyle='#010850'
  for(const [a,b,c,d] of flock){
   const f=a*5.2+t*.34, u=.74+.172*cos(f)+.065*b+.065*sin(t*.7+c)+x*.035
   const v=.275+.065*sin(f*1.7+t*.21)+.051*b+.025*sin(u*23.+t)+.028*y
   const px=w*(small?u*1.48-.49:u),py=h*(small?.486+.48*v:v)
   const sz=(1.3+Math.pow(d,4)*5.5)*(small?.7:Math.min(1.22,w/1150))
   const wing=.19+.59*sin(14*t+25*a+7*b)
   air.globalAlpha=.38+.56*d
   air.save();air.translate(px,py);air.rotate(.27*sin(f*2)+.18*b);air.scale(sz,sz)
   air.beginPath();air.moveTo(-1,-wing);air.quadraticCurveTo(-.39,-wing*.8,0,0);air.quadraticCurveTo(.38,-wing*.91,1,-wing);air.lineTo(.24,.14);air.lineTo(-.03,.34);air.closePath();air.fill();air.restore()
  }
 }
 function restart(){cancelAnimationFrame(frame);last=-100;draw(performance.now())}
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;restart()}).observe(canvas)
 document.addEventListener('visibilitychange',restart);window.addEventListener('resize',restart);motionPref.onchange=restart;restart()
}
sky()


let audio
sound.onclick=async()=>{
 if(!audio){
 audio=new AudioContext()
 const src=audio.createBufferSource(),buf=audio.createBuffer(1,audio.sampleRate*8,audio.sampleRate),samples=buf.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=(random()-.5)*(.22+.11*sin(i/samples.length*2*PI))
 src.buffer=buf;src.loop=true
 const filter=audio.createBiquadFilter();filter.frequency.value=570
 src.connect(filter).connect(audio.destination);src.start();await audio.resume()
 }else if(audio.state==='running')await audio.suspend();else await audio.resume()
 sound.setAttribute('aria-pressed',audio.state==='running')
}




// Reveal each group once. Observe its actual viewport entry, including link jumps.
function motion(){
 const reduced=matchMedia('(prefers-reduced-motion:reduce)')
 if(reduced.matches||!('IntersectionObserver' in window))return
 const observer=new IntersectionObserver(entries=>{
  let lag=0
  for(const entry of entries){
   if(!entry.isIntersecting)continue
   const el=entry.target
   observer.unobserve(el)
   el.style.setProperty('--lag',lag+'ms')
   el.classList.add('seen')
   lag=Math.min(160,lag+75)
  }
 },{rootMargin:'0px 0px -5% 0px'})
 for(const node of document.querySelectorAll('#stats,#coins,.controls,#about h2,#about details')){
  node.dataset.enter=''
  observer.observe(node)
 }

}
motion()



$('quickName').value=$('nameInput').value
$('quickForm').onsubmit=e=>{e.preventDefault();$('nameInput').value=$('quickName').value.trim();openBuilder()}
studio.addEventListener('close',()=>{$('quickName').value=$('nameInput').value;cancelReplacement()})
function setDraftBusy(busy){
 for(const id of ['reviewCoin','storeDraft','importDraft','newDraft','logo','removeLogo','resetYes'])$(id).disabled=busy
}
let replacement=null
function cancelReplacement(){
 replacement=null;$('resetDraft').hidden=true
}
function requestReplacement(item){
 replacement=item
 $('resetDraft').hidden=false
 $('replaceText').textContent=item?'Replace the open form with this draft? Your saved copy stays unchanged until you save.':'Clear this form and its saved draft on this device? Confirmed launches and downloaded plans stay available.'
 $('resetYes').textContent=item?'Load draft':'Clear draft'
 $('resetNo').focus()
}
$('resetNo').onclick=cancelReplacement
$('newDraft').onclick=()=>requestReplacement(null)
$('resetYes').onclick=()=>{
 if(loading||$('resetDraft').hidden)return
 const item=replacement
 if(!item)try{localStorage.removeItem(key)}catch{$('notice').textContent='Cannot clear browser storage.';return}
 form.reset();logo=item?.logo||''
 $('nameInput').value=item?.name||''
 for(const k of ['ticker','description','website','twitter'])$(k).value=item?.[k]||''
 for(const id of Object.keys(rules()))$(id).value=item?.percentages[id]??$(id).defaultValue
 $('quickName').value=$('nameInput').value
 $('headerCreate').textContent=item?'Edit draft':'Create coin'
 $('continue').textContent='Return to coin details'
 form.querySelector('details').open=!!(item?.website||item?.twitter)
 cancelReplacement();identity();render(true)
 $('notice').textContent=item?'Imported for review. Save draft to keep it here.':'Draft cleared.'
 $('nameInput').focus()
}
$('importDraft').onclick=()=>{cancelReplacement();$('draftFile').click()}
$('draftFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file||loading)return
 loading=true;setDraftBusy(true)
 try{
  if(file.size>160000)throw Error()
  const a=JSON.parse(await file.text())
  if(a?.mode!=='draft'||typeof a.name!=='string'||!a.name.trim()||new TextEncoder().encode(a.name).length>32||typeof a.ticker!=='string'||!/^[a-z0-9]{1,10}$/i.test(a.ticker))throw Error()
  for(const id of ['description','website','twitter']){
   const el=$(id).cloneNode()
   if(typeof a[id]!=='string'||a[id].length>el.maxLength)throw Error()
   el.value=a[id]
   if(el.value!==a[id]||!el.checkValidity())throw Error()
  }
  for(const id of Object.keys(rules())){
   const n=a.percentages?.[id]
   if(!Number.isInteger(n)||n%5||n<+$(id).min||n>+$(id).max)throw Error()
  }
  if(typeof a.logo!=='string'||a.logo.length>130000)throw Error()
  if(a.logo){
   if(!/^data:image\/(png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(a.logo))throw Error()
   const image=new Image();image.src=a.logo;await image.decode()
   if(image.naturalWidth!==512||image.naturalHeight!==512)throw Error()
  }
  if(studio.open)requestReplacement(a)
 }catch{$('notice').textContent='Choose a valid Flux draft JSON file. Your current draft is unchanged.'}
 finally{loading=false;setDraftBusy(false)}
}
form.addEventListener('invalid',e=>{if(e.target.closest('details'))form.querySelector('details').open=true},true)
function showNotice(){if(studio.open&&!form.hidden)$('notice').scrollIntoView({block:'nearest',behavior:'instant'})}
new MutationObserver(showNotice).observe($('notice'),{childList:true})
form.addEventListener('input',()=>{cancelReplacement();$('notice').textContent=''})

$('ticker').addEventListener('input',e=>{const t=e.target,pos=t.selectionStart;t.value=t.value.toUpperCase();t.setSelectionRange(pos,pos)})
