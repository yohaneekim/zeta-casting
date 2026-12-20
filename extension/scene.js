if (window !== top && /^https:\/\/(www\.)?zeta-ai\.io$/.test(location.ancestorOrigins[0])) {
  let selected = ''
  document.addEventListener('selectionchange', () => {
    const text = getSelection().toString().trim()
    if(text) selected = text.slice(-250)
  })
  chrome.runtime.onMessage.addListener((request, sender, reply) => {
    if(request.action==='startAuto') reply(AutoReplies.start(request))
    if(request.action==='stopAuto') {AutoReplies.stop();reply(true)}
    if(request.action==='choices') {
      const buttons=Array.from(document.querySelectorAll('button')).filter(b=>b.getClientRects().length)
      const send=buttons.findIndex(b=>b.ariaLabel==='Send')
      const options=send<0 ? [] : buttons.slice(send+1).filter(b=>!b.disabled && b.innerText.trim().length>2)
      reply(options.length===3 ? options.map(b=>b.innerText.trim()) : [])
    }
    if(request.action === 'highlight') {
      const button = Array.from(document.querySelectorAll('button')).find(b=>
        /^(Suggested replies|답변 추천)$/.test(b.ariaLabel || b.title || b.innerText.trim()))
      if(button) {
        button.focus({preventScroll:true})
        button.animate([{outline:'4px solid #baa2ff'},{outline:'4px solid transparent'}], {duration:950,iterations:4})
      }
      reply(Boolean(button))
    }
    if(request.action === 'insert') reply(ZetaPage.insert(request.line))
    if(request.action === 'read') reply({selected, recent:ZetaPage.recent()})
  })
}
