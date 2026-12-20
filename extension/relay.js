chrome.runtime.onMessage.addListener((request, sender, reply) => {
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
