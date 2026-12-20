;(async()=>{
  const id=location.hash.slice(1)
  const task=(await chrome.storage.session.get(id))[id]
  const $=selector=>document.querySelector(selector)
  const status=$('output')
  if(!task) {$('#run').disabled=true;status.textContent='캐스팅에서 다시 열어 주세요.';return}
  await chrome.storage.session.remove(id)
  $('#source').value=task.text
  $('#run').onclick=async()=>{
    const input=$('#source').value.trim()
    const key=$('#key').value.trim()
    if(!key||!input) return status.textContent='설정과 API 키가 필요합니다.'
    $('#run').disabled=true
    $('#apply').disabled=true
    status.textContent='요약 중…'
    try {
      $('#result').value=await Summary.cloud(input,key)
      status.textContent='결과를 검토하세요.'
      $('#apply').disabled=false
    } catch(err) {
      status.textContent='요약 실패 · '+err.message+' · 키와 사용량을 확인하세요.'
    } finally {$('#run').disabled=false;$('#key').value=''}
  }
  $('#apply').onclick=async()=>{
    const text=$('#result').value.trim()
    if(!text) return
    const ok=await chrome.tabs.sendMessage(task.tab,{id,text},{documentId:task.documentId}).catch(()=>false)
    if(ok) window.close()
    else status.textContent='원래 창의 편집 상태가 바뀌었어요. 결과를 직접 복사해 주세요.'
  }
})()
