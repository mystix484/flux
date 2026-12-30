import {marker,decodeLaunch} from './directory.mjs'
const $=id=>document.getElementById(id)
const topics=[...document.querySelectorAll('#subjects button')]
topics.forEach((button,i)=>button.onclick=()=>{
 topics.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
 document.querySelectorAll('.answers').forEach((group,j)=>group.hidden=j!==i)
})
function el(tag,txt,cls){
 const node=document.createElement(tag)
 if(txt)node.textContent=txt
 if(cls)node.className=cls
 return node
}
function link(title,url){
 const a=el('a',title)
 a.href=url;a.target='_blank';a.rel='noopener noreferrer'
 return a
}
function row(coin){
 const line=el('article',null,'coinRow')
 const info=el('div')
 info.append(el('strong',coin.name),el('span',' $'+coin.symbol))
 const address=el('button',coin.mint,'copyMint')
 address.title='Copy mint address'
 address.onclick=async()=>{
  try{await navigator.clipboard.writeText(coin.mint);address.textContent='Copied';setTimeout(()=>address.textContent=coin.mint,1400)}
  catch{address.textContent=coin.mint;const range=document.createRange();range.selectNodeContents(address);getSelection().removeAllRanges();getSelection().addRange(range)}
 }
 info.append(address)
 const actions=el('div',null,'coinLinks')
 actions.append(link('Solscan','https://solscan.io/tx/'+coin.signature),link('Pump.fun','https://pump.fun/coin/'+coin.mint))
 try{
  const plan=JSON.parse(localStorage.getItem('flux-plan:'+coin.mint))
  if(plan?.launch===coin.signature&&plan.mint===coin.mint&&plan.status==='inactive'){
   const download=el('button','Save plan')
   download.title='Download your inactive plan from this device'
   download.onclick=()=>{
    const a=el('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)],{type:'application/json'}))
    a.download='flux-'+coin.mint+'.json';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),2000)
   }
   const view=el('button','View plan')
   view.onclick=()=>window.dispatchEvent(new CustomEvent('fluxview',{detail:plan}))
   actions.append(view,download)
  }
 }catch{}
 line.append(el('span',coin.symbol.slice(0,2),'monogram'),info,el('small',coin.time?new Date(coin.time*1000).toLocaleDateString():''),actions)
 return line
}
function empty(error){
 const box=el('div',null,'noCoins')
 const copy=el('div')
 copy.append(el('h3',error?'Launch list unavailable':'No launches listed yet'),el('p',error?'Solana didn’t return the full list. Try Refresh.':'New coins appear here after confirmation.','hint'))
 const create=el('button','Create coin','primary')
 create.onclick=()=>$('continue').click()
 box.append(copy,create)
 return box
}
async function read(method,params){
 for(const host of ['solana-rpc.publicnode.com','api.mainnet-beta.solana.com']){
  try{
   const res=await fetch('https://'+host,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(6500)})
   if(res.ok){const data=await res.json();if(data.result!=null)return data.result}
  }catch{}
 }
 throw Error('Unavailable')
}
let busy=false,queued=false
const cache=new Map()
async function load(){
 if(busy){queued=true;return}
 busy=true
 const list=$('coinResults'),status=$('directoryStatus'),button=$('refreshCoins')
 button.disabled=true;button.textContent='Checking…';list.setAttribute('aria-busy','true')
 const pending=new Map(),coins=[]
 let failed=false
 try{
  const recent=await read('getSignaturesForAddress',[marker,{limit:12,commitment:'confirmed'}])
  for(const r of recent)if(!r.err)pending.set(r.signature,null)
 }catch{failed=true}
 try{
  for(const k of Object.keys(localStorage).filter(k=>k.startsWith('flux-plan:')).slice(-12)){
   const local=JSON.parse(localStorage.getItem(k))
   if(/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(local.launch))pending.set(local.launch,local)
  }
 }catch{}
 const queue=[...pending]
 async function worker(){
 while(queue.length){
  const [id,local]=queue.shift()
  try{
   const tx=cache.get(id)||await read('getTransaction',[id,{encoding:'json',commitment:'confirmed',maxSupportedTransactionVersion:0}])
   if(tx.slot&&tx.meta&&!tx.meta.err)cache.set(id,tx)
   const coin=decodeLaunch(tx,id,local)
   if(coin&&!coins.some(c=>c.mint===coin.mint))coins.push(coin)
  }catch{failed=true}
 }
 }
 await Promise.all([worker(),worker(),worker()])
 coins.sort((a,b)=>b.time-a.time)
 const tagged=coins.filter(c=>c.tagged),older=coins.filter(c=>!c.tagged)
 list.replaceChildren(...(tagged.length?tagged.map(row):[empty(failed)]))
 $('earlier').hidden=!older.length;$('earlierCoins').replaceChildren(...older.map(row))
 status.textContent=failed&&tagged.length?'Some launches couldn’t be checked. Refresh to retry.':tagged.length?'Latest confirmed launches · Check the mint address before trading.':''
 button.disabled=false;button.textContent='Refresh';list.setAttribute('aria-busy','false');busy=false
 if(queued){queued=false;load()}
}
$('refreshCoins').onclick=load
window.addEventListener('fluxconfirmed',()=>setTimeout(load,1500))
const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){observer.disconnect();load()}},{rootMargin:'240px'})
observer.observe($('coins'))
