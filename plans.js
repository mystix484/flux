// Read-only dashboard. No wallet calls, signing, order submission or backend credentials.
const el=id=>document.getElementById(id)
const panel=el('watchPlan')
let epoch=0,timer,current,last
const note=text=>el('planNote').textContent=text
const format=value=>(Number(value)/1e9).toLocaleString(undefined,{maximumSignificantDigits:6})+' SOL'
function stop(){
 epoch++;clearTimeout(timer);current=null;last=null;panel.hidden=true;note('')
}
el('stopPlan').onclick=stop
const sdk=()=>import('./chain.mjs?v=watch1')
async function monitor(token){
 if(!current||token!==epoch||document.hidden)return
 try{
  const {plan,api}=current
  const data=await api.rpc('getMultipleAccounts',[api.addresses(plan.mint),{commitment:'finalized',encoding:'base64'}])
  if(token!==epoch)return
  const point=api.readCap(plan.mint,data)
  const time=await api.rpc('getBlockTime',[point.slot])
  if(token!==epoch)return
  const age=Date.now()-time*1000
  if(!Number.isSafeInteger(time)||age<0||age>35000)throw Error('Clock or data outside the freshness window.')
  last=api.thresholds(last,point,plan.percentages.drop)
  el('watchCap').textContent=format(last.cap)
  el('watchHigh').textContent=format(last.high)
  el('watchTrigger').textContent=format(last.trigger)
  el('watchStatus').textContent=(last.dip?'Below the planned threshold':last.record?'New session high':'Above the planned threshold')+' · '+new Date(time*1000).toLocaleTimeString()
 }catch(e){
  if(token!==epoch)return
  el('watchCap').textContent='—'
  el('watchStatus').textContent=String(e.message).slice(0,125)
  if(/graduated|Only standard/.test(e.message))return
 }
 if(token===epoch&&!document.hidden)timer=setTimeout(()=>monitor(token),15000)
}
document.addEventListener('visibilitychange',()=>{
 if(!current)return
 clearTimeout(timer);epoch++
 el('watchCap').textContent='—'
 el('watchStatus').textContent='Checking finalized market data…'
 if(!document.hidden)monitor(epoch)
})
async function openPlan(data){
 stop()
 const token=epoch
 note('Checking the launch on Solana…')
 try{
  const api=await sdk(),plan=api.parsePlan(data)
  await api.mainnet()
  const receipt=await api.rpc('getTransaction',[plan.launch,{encoding:'json',commitment:'finalized',maxSupportedTransactionVersion:0}])
  const coin=api.matchPlan(plan,receipt)
  if(token!==epoch)return
  current={api,plan}
  const r=plan.percentages
  el('watchName').textContent=coin.name+' · $'+coin.symbol
  el('watchMint').textContent=plan.mint
  el('watchMint').href='https://solscan.io/tx/'+plan.launch
  el('watchRules').textContent='Planned drop '+r.drop+'% · Fee allocation '+r.spend+'% · Burn '+r.burn+'%'
  for(const id of ['watchCap','watchHigh','watchTrigger'])el(id).textContent='—'
  el('watchStatus').textContent='Checking finalized market data…'
  el('keepPlan').hidden=false
  note('');panel.hidden=false
  panel.scrollIntoView({block:'nearest'})
  monitor(token)
 }catch(e){if(token===epoch)note('Plan unavailable. '+String(e.message).slice(0,160))}
}
el('keepPlan').onclick=()=>{
 if(!current)return
 try{
  const key='flux-plan:'+current.plan.mint,prior=localStorage.getItem(key)
  if(prior&&JSON.stringify(current.api.parsePlan(JSON.parse(prior)))!==JSON.stringify(current.plan))throw Error('conflict')
  localStorage.setItem(key,JSON.stringify(current.plan))
  el('keepPlan').hidden=true;note('Plan saved to this browser.')
  window.dispatchEvent(new Event('fluxconfirmed'))
 }catch(e){note(e.message==='conflict'?'A different plan is already saved for this mint. No changes made.':'Browser storage unavailable. Keep your original file.')}
}
el('openPlan').onclick=()=>el('planFile').click()
el('planFile').onchange=async event=>{
 const file=event.target.files[0];event.target.value=''
 if(!file)return
 try{
  if(file.size>8192)throw Error()
  await openPlan(JSON.parse(await file.text()))
 }catch{note('Choose a downloaded Flux launch plan JSON file.')}
}
window.addEventListener('fluxview',event=>openPlan(event.detail))
