(()=>{
const dialog=$('walletDialog'),action=$('launchAction'),message=text=>$('launchStatus').textContent=text
let provider=null,account='',brand='',working=false,prepared=null,info=null,uri='',previous='',sent=null,chains
const sdk=()=>chains??=import('./chain.mjs?v=watch1').catch(()=>{chains=null;throw Error('Could not load the launch tools. Reload Flux and try again.')})
new MutationObserver(()=>{if(studio.open&&!$('review').hidden&&$('launchStatus').textContent)$('launchStatus').scrollIntoView({block:'nearest',behavior:'instant'})}).observe($('launchStatus'),{childList:true})
const clip=a=>a.slice(0,4)+'…'+a.slice(-4)
const get=name=>name==='Phantom'?(window.phantom?.solana??(window.solana?.isPhantom?window.solana:null)):window.solflare
function ui(){
 $('connectText').textContent=account?clip(account):'Connect wallet'
 $('walletTitle').textContent=account?'Your wallet':'Connect wallet'
 $('choices').hidden=!!account;$('account').hidden=!account
 $('walletName').textContent=brand;$('address').textContent=account
 $('creator').textContent=account?brand+' · '+account:''
 $('lastReceipt').hidden=!sent
 $('resumeReceipt').textContent=sent?(sent.confirmed?'Confirmed':'Check pending launch')+' · '+(sent.name||'Coin')+' · '+clip(sent.mint):''
 $('receiptView').hidden=!sent
 $('reviewData').hidden=!!sent
 $('exportDraft').hidden=!!sent
 $('backEdit').hidden=!!sent
 if(sent){
  $('receiptName').textContent=sent.name||'Launch receipt'
  $('receiptMint').textContent='Mint · '+sent.mint
  $('receiptCreator').textContent=sent.creator?'Creator · '+sent.creator:''
  if(!$('review').hidden)$('studioTitle').textContent=sent.confirmed?'Coin launched':'Launch pending'
 }
 $('creator').hidden=!!sent
 $('permission').hidden=!!uri||!!sent
 $('metaLink').hidden=!uri||!!sent
 if(uri)$('metaLink').href=uri
 $('estimate').hidden=!prepared||!!sent
 $('txLink').hidden=!sent
 $('coinLink').hidden=!sent?.confirmed
 $('exportPlan').hidden=!(sent?.confirmed&&sent.percentages&&sent.creator)
 const rules=sent?.percentages||info?.percentages
 if(rules){
  $('allocation').textContent='Planned split · '+rules.spend+'% reserve / '+(100-rules.spend)+'% creator'
  $('reviewRules').textContent='Use the reserve after a '+rules.drop+'% drop from the high. Burn '+rules.burn+'% of bought tokens at the next record.'
 }
 $('backEdit').disabled=working||!!sent&&!sent.confirmed
 $('closeStudio').disabled=working
 action.disabled=working
 action.textContent=!sent&&info&&!info.logo?'Add a logo':sent?(sent.confirmed?'Done':'Check confirmation'):!account?'Connect wallet':!uri?'Publish & estimate':prepared?'Approve in wallet':'Estimate launch'
 for(const name of ['Phantom','Solflare'])$('choose'+name).querySelector('small').textContent=typeof get(name)?.connect==='function'?'Detected':'Get wallet'
}
function openWallet(){
 $('walletStatus').textContent='';$('install').hidden=true;ui();dialog.showModal()
 $("network").textContent="Checking Solana mainnet…"
 sdk().then(chain=>chain.mainnet()).then(()=>{$("network").textContent="Solana mainnet available"}).catch(err=>{$("network").textContent="Launch unavailable. "+err.message})
}
$('connect').onclick=openWallet;$('dismiss').onclick=()=>dialog.close()
function reset(){
 provider?.off?.('disconnect',reset);provider?.off?.('accountChanged',changed)
 provider=null;account='';brand='';prepared=null;ui()
}
function changed(key){
 if(!key)return reset()
 account=key.toString();prepared=null;ui()
 if(studio.open)message('Account changed. Review the creator address again.')
}
async function connect(name){
 const p=get(name)
 $('install').hidden=true
 if(typeof p?.connect!=='function'){
  $('walletStatus').textContent='Open Flux in a browser with '+name+' installed or in its mobile wallet browser.'
  $('install').href=name==='Phantom'?'https://phantom.com/download':'https://solflare.com/download/'
  $('install').textContent='Get '+name;$('install').hidden=false;return
 }
 $('choosePhantom').disabled=$('chooseSolflare').disabled=true
 $('walletStatus').textContent='Waiting for '+name+'…'
 try{
  await p.connect()
  if(!p.publicKey||typeof p.signTransaction!=='function')throw Error('Wallet unavailable')
  provider=p;brand=name;account=p.publicKey.toString()
  p.on?.('disconnect',reset);p.on?.('accountChanged',changed)
  dialog.close();ui()
 }catch{$('walletStatus').textContent='Connection cancelled or unavailable. Unlock your wallet and try again.'}
 finally{$('choosePhantom').disabled=$('chooseSolflare').disabled=false}
}
$('choosePhantom').onclick=()=>connect('Phantom');$('chooseSolflare').onclick=()=>connect('Solflare')
$('disconnect').onclick=async()=>{const p=provider;try{await p?.disconnect()}finally{reset();dialog.close()}}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(account);$('walletStatus').textContent='Address copied.'}catch{$('walletStatus').textContent='Select the address above to copy it.'}}
studio.addEventListener('cancel',e=>{if(working)e.preventDefault()})
function receipt(r){
 sent=r
 $('txLink').href='https://solscan.io/tx/'+r.id
 $('coinLink').href='https://pump.fun/coin/'+r.mint
 try{localStorage.setItem('flux-last-launch',JSON.stringify(r))}catch{if(!r.confirmed){sent=null;throw Error('Enable browser storage to keep your receipt. Nothing sent.')}}
 ui()
}
function resume(){
 if(!sent||working)return
 form.hidden=true;$('review').hidden=false
 if(!studio.open)studio.showModal()
 ui();studio.scrollTop=0
 message(sent.confirmed?'Confirmed on Solana. Your plan is inactive.':'Check this transaction before starting another launch.')
 action.focus()
}
$('resumeReceipt').onclick=resume
$('reviewCoin').addEventListener('click',event=>{
 if(sent){event.stopImmediatePropagation();resume()}
},true)
function launchPlan(){
 if(!sent?.confirmed||!sent.percentages||!sent.creator)throw Error('No confirmed plan')
 return {version:1,network:'mainnet-beta',status:'inactive',mint:sent.mint,creator:sent.creator,launch:sent.id,percentages:{...sent.percentages}}
}
$('exportPlan').onclick=()=>{
 const plan=launchPlan(),link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)],{type:'application/json'}))
 link.download='flux-'+plan.mint+'.json';link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
function clearReceipt(){
 const oldId=sent?.id
 sent=null;prepared=null;uri='';previous=''
 try{if(JSON.parse(localStorage.getItem('flux-last-launch'))?.id===oldId)localStorage.removeItem('flux-last-launch')}catch{}
}
function review(){
 info=draft()
 const fingerprint=JSON.stringify([info.name,info.ticker,info.logo,info.description,info.website,info.twitter])
 if(previous!==fingerprint){uri='';previous=fingerprint}
 prepared=null;message('')
 $('reviewDescription').textContent=info.description
 $('socials').textContent=[info.twitter,info.website].filter(Boolean).join(' · ')
 if(sent)message((sent.name||'Previous coin')+' · '+sent.mint+(sent.confirmed?' confirmed.':' pending. Check this earlier request before continuing.'))
 else if(!info.logo)message('Add a logo to launch, or download this draft to finish later.')
 ui()
}
$('reviewCoin').addEventListener('click',()=>{if(!$('review').hidden)review()})
async function confirm(chain,repeat){
 for(let i=0;i<(repeat?14:1);i++){
  if(i)await new Promise(resolve=>setTimeout(resolve,2300))
  const status=await chain.status(sent.id)
  if(status==='confirmed'){
   receipt({...sent,confirmed:true})
   window.dispatchEvent(new Event("fluxconfirmed"))
   if(sent.percentages&&sent.creator){
    try{localStorage.setItem('flux-plan:'+sent.mint,JSON.stringify(launchPlan()))}
    catch{message('Confirmed. Browser storage is full. Download the launch plan before closing.');return}
   }
   message('Confirmed on Solana. Mint '+sent.mint+'. Pump.fun indexing may take a moment.');return
  }
  if(status==='failed'){
   clearReceipt();editDetails();$('notice').textContent='Solana reported a failed launch. Check your wallet before retrying.';return
  }
  if(await chain.rpc('getBlockHeight',[{commitment:'finalized'}])>sent.expiry){
   const mint=await chain.rpc('getAccountInfo',[sent.mint,{encoding:'base64',commitment:'finalized'}])
   if(mint.value===null){clearReceipt();editDetails();$('notice').textContent='The transaction expired without a mint. Review details before preparing again.';return}
  }
 }
 message('Confirmation pending. Check Solscan before retrying. Do not launch twice.')
}
action.onclick=async()=>{
 if(working)return
 if(!prepared||sent)return advance()
 if(!navigator.locks)return message('Open Flux in a browser with Web Locks support to prevent duplicate submissions.')
 try{
  await navigator.locks.request('flux-wallet-launch',{ifAvailable:true},async lock=>{
   if(!lock)return message('Another Flux tab is launching a coin. Check that tab before continuing.')
   if(localStorage.getItem('flux-last-launch'))return message('A previous launch has a receipt in this browser. Reload Flux and open it under Coins.')
   if(!studio.open||!prepared||sent)return
   await advance()
  })
 }catch{message('Could not reserve this launch. Check your wallet and browser storage before trying again.')}
}
async function advance(){
 if(working)return
 if(sent?.confirmed){clearReceipt();editDetails();studio.close();ui();return}
 if(!sent&&!info?.logo){editDetails();$('notice').textContent='Choose a logo before launching.';return}
 if(!sent&&!account)return openWallet()
 working=true;ui()
 const user=account,p=provider
 try{
  const chain=await sdk()
  if(sent){message('Checking Solana…');return await confirm(chain,false)}
  if(p?.publicKey?.toString()!==user||!account)throw Error('Reconnect your wallet.')
  if(!prepared){
   message('Checking Solana mainnet…')
   await chain.mainnet()
   if(!uri){
    if(!navigator.locks)throw Error('Open Flux in a browser with Web Locks support to prevent duplicate submissions.')
    if(!crypto.subtle)throw Error('Use a secure browser with Web Crypto support.')
    try{localStorage.setItem('flux-storage-check','1');localStorage.removeItem('flux-storage-check')}catch{throw Error('Enable browser storage so Flux can recover a pending launch.')}
    const balance=await chain.rpc('getBalance',[user,{commitment:'confirmed'}])
    if(!Number.isSafeInteger(balance.value)||balance.value<=0)throw Error('The creator wallet needs SOL for network fees and account rent.')
    if(account!==user||provider!==p||p?.publicKey?.toString()!==user)throw Error('Wallet changed. Review the creator.')
    uri=await chain.metadata(info,message)
   }
   message('Simulating coin creation on Solana…')
   const quote=await chain.prepare(user,info,uri)
   if(account!==user||p!==provider)throw Error('Wallet changed. Prepare again.')
   prepared=quote
   $('estimate').textContent='Estimated debit '+(quote.cost/1e9).toFixed(9)+' SOL including network fee '+(quote.fee/1e9).toFixed(9)+' SOL. Mint '+quote.mint
   message('Check the amount and mint. Wallet approval submits an irreversible mainnet transaction.')
  }else{
   const q=prepared;prepared=null
   message('Review the transaction in your wallet…')
   await chain.submit(q,p,id=>{receipt({id,mint:q.mint,expiry:q.expiry,name:info.name,creator:user,percentages:{...info.percentages}});message('Submitting to Solana…')})
   message('Checking confirmation…');await confirm(chain,true)
  }
 }catch(err){
  message(sent?'Confirmation unknown for '+sent.mint+'. Check Solscan or check confirmation again.':String(err.message||'Request cancelled.').slice(0,240))
 }finally{working=false;ui()}
}
try{
 const r=JSON.parse(localStorage.getItem('flux-last-launch'))
 if(r&&Number.isSafeInteger(r.expiry)&&r.expiry>0&&/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(r.id)&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(r.mint))receipt({...r,confirmed:false})
}catch{}
ui()
})()

