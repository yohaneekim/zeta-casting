importScripts('replies.js')
const slot=tab=>'auto:'+tab
const running=new Map()
async function stop(tab) {
  running.get(tab)?.abort()
  await chrome.storage.session.remove(slot(tab))
  await chrome.tabs.sendMessage(tab,{action:'stopAuto'}).catch(()=>{})
}
chrome.tabs.onRemoved.addListener(tab=>{running.get(tab)?.abort();chrome.storage.session.remove(slot(tab))})
chrome.tabs.onUpdated.addListener((tab,change)=>{
  if(change.status==='loading') stop(tab)
})
async function valid(task,opening=false) {
  return chrome.tabs.sendMessage(task.tab,{checkAuto:task.url,profile:task.profile,opening},{documentId:task.documentId}).catch(()=>false)
}
async function enable({task,key}) {
  if(!await valid(task,true)) return false
  await stop(task.tab)
  const token=crypto.randomUUID()
  await chrome.storage.session.set({[slot(task.tab)]:{...task,key,token}})
  const ok=await chrome.tabs.sendMessage(task.tab,{action:'startAuto',token,name:task.profile.name}).catch(()=>false)
  if(!ok) await stop(task.tab)
  return ok
}
async function recommend(tab,{token,turns}) {
  const task=(await chrome.storage.session.get(slot(tab)))[slot(tab)]
  if(!task || task.token!==token || !await valid(task)) return {expired:true}
  if((await chrome.storage.session.get(slot(tab)))[slot(tab)]?.token!==token) return {expired:true}
  running.get(tab)?.abort()
  const controller=new AbortController()
  running.set(tab,controller)
  try {
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(25000)])
    return {lines:await Replies.generate(task.profile,turns,task.key,signal)}
  } catch(e) {
    return {error:e.message==='429'?'사용량 한도를 확인하세요.':/^(400|401|403)$/.test(e.message)?'키와 API 설정을 확인하세요.':'추천을 불러오지 못했어요.'}
  } finally {if(running.get(tab)===controller) running.delete(tab)}
}
chrome.runtime.onMessage.addListener((request, sender, reply) => {
  const tab=sender.tab?.id
  if(request.target==='enable' && sender.url?.split('#')[0]===chrome.runtime.getURL('auto.html')) {
    enable(request).then(reply,()=>reply(false))
    return true
  }
  if(tab==null) return
  if(request.target==='stopAuto') {
    stop(tab).then(()=>reply(true),()=>reply(false))
    return true
  }
  if(request.target==='recommend' && sender.frameId!==0 && sender.origin==='https://frame.pingpong.ai') {
    recommend(tab,request).then(reply,()=>reply({expired:true}))
    return true
  }
  if(request.target==='setupAuto' && sender.frameId===0) {
    const id=crypto.randomUUID()
    const task={tab,documentId:sender.documentId,url:sender.url,profile:request.profile}
    chrome.storage.session.set({[id]:task})
      .then(()=>chrome.windows.create({type:'popup',width:460,height:580,url:chrome.runtime.getURL('auto.html#'+id)}))
      .then(()=>reply(true),()=>reply(false))
    return true
  }
  if(request.target==='summary' && sender.tab && sender.frameId===0) {
    const id=crypto.randomUUID()
    chrome.storage.session.set({[id]:{text:request.text,tab:sender.tab.id,documentId:sender.documentId}})
      .then(()=>chrome.windows.create({type:'popup',width:530,height:740,url:chrome.runtime.getURL('gemini.html#'+id)}))
      .then(()=>reply({id}),()=>reply(null))
    return true
  }
  if (!sender.tab || sender.frameId !== 0 || request.target !== 'scene') return
  chrome.tabs.sendMessage(sender.tab.id, {action:request.action, line:request.line})
    .then(reply, () => reply(null))
  return true
})
