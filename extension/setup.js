;(async()=>{
  const id=location.hash.slice(1)
  const task=(await chrome.storage.session.get(id))[id]
  const $=s=>document.querySelector(s)
  const fail=()=>{$('output').textContent='해당 방에서 캐스팅을 다시 열어 주세요.'}
  if(!task?.profile) return fail()
  await chrome.storage.session.remove(id)
  $('strong').textContent=task.profile.name+' · '+task.profile.tone
  $('button').disabled=false
  $('form').onsubmit=async e=>{
    e.preventDefault()
    const key=$('input').value.trim()
    if(!key) return
    $('button').disabled=true
    $('input').value=''
    const ok=await chrome.runtime.sendMessage({target:'enable',task,key}).catch(()=>false)
    if(ok) window.close()
    else fail()
  }
})()
