const ZetaPage = (() => {
  const visible = el => el.checkVisibility({visibilityProperty:true,opacityProperty:true}) && el.getClientRects().length
  const all = selector => Array.from(document.querySelectorAll(selector)).filter(visible)
  function cast() {
    return all('.heading2').filter(el => el.parentElement.matches('.bg-gray-sub1') && el.nextElementSibling)
      .map(el => ({name:el.innerText.trim(), bio:el.nextElementSibling.innerText.trim()}))
      .filter(p => p.name && p.name.length <= 50 && p.bio)
  }
  function fields() {
    return all('input:is([type=text],:not([type])),textarea,[contenteditable=true],[contenteditable=plaintext-only]')
      .filter(el => !el.disabled && !el.readOnly)
      .map(el => ({el, label:[el.placeholder,el.ariaLabel,el.name,el.dataset.placeholder,
        el.labels?.[0]?.innerText,el.previousElementSibling?.innerText?.slice(0,20)].join(' ')}))
  }
  function write(el,value) {
    el.focus()
    if (el.isContentEditable) el.textContent = value
    else Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value)
    el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:value}))
    el.dispatchEvent(new Event('change',{bubbles:true}))
  }
  const occupied = el => (el.value ?? el.innerText).trim()
  const tooLong = (el,s) => el.maxLength >= 0 && s.length > el.maxLength
  const chat = /내용 입력하기|메시지|메세지|대사를|답장을|대화를 입력|채팅 입력|message/i
  function dialog() {
    return all('[role=dialog],dialog').find(d=>d.innerText.includes('새 대화 프로필'))
  }
  async function openForm() {
    const steps = [
      /^(Open chat menu|대화 메뉴 열기)$/,
      /^대화 프로필(?! 추가)/,
      /^대화 프로필 추가$/
    ]
    let next=0
    for(let i=0;i<40;i++) {
      if(dialog() && fields().some(f=>dialog().contains(f.el))) return true
      const buttons=all('button')
      for(let j=2;j>=next;j--) {
        const b=buttons.find(el=>[el.ariaLabel,el.innerText.trim()].some(t=>steps[j].test(t)))
        if(!b) continue
        b.click()
        next=j+1
        break
      }
      await new Promise(resolve=>setTimeout(resolve,100))
    }
    return false
  }
  function fill(p) {
    const form=dialog()
    if(!form) return '제타의 새 대화 프로필 창에서 사용하세요.'
    const inputs = fields().filter(f=>form.contains(f.el))
    const names = inputs.filter(f => /이름|닉네임|name/i.test(f.label))
    const bios = inputs.filter(f => /설명|소개|설정|특징|정보|description|bio/i.test(f.label) && !chat.test(f.label))
    if(!bios.length && inputs.length===2 && names.length===1) bios.push(inputs.find(f=>f!==names[0]))
    const a = names[0]?.el, b = bios[0]?.el
    if(names.length!==1 || bios.length!==1 || a===b)
      return '제타의 새 대화 프로필을 열어 주세요. 인식이 안 되면 아래 복사를 이용하세요.'
    const desc = Voice.description(p)
    if(occupied(a)||occupied(b)) return '이미 내용이 있어요. 빈 프로필에서 시도해 주세요.'
    if(tooLong(a,p.name)||tooLong(b,desc)||desc.length>1000) return '입력 한도를 넘었어요. 편집에서 이름이나 설정을 줄여 주세요.'
    write(a,p.name)
    write(b,desc)
    return '제타에서 이름과 설명을 확인하고 직접 저장해 주세요.'
  }
  function composer() {
    const targets = fields().filter(f => chat.test(f.label))
    return targets.length===1 ? targets[0].el : null
  }
  function insert(line) {
    const el = composer()
    if(!el) return false
    if(occupied(el)||tooLong(el,line)) return false
    write(el,line)
    return true
  }
  function history() {
    const bubbles = '[data-message-id],[data-message-author-role],[data-testid="message"],[data-sender],[data-sender-type],[data-is-mine],[data-message-role],.message-bubble,.message-incoming,.message-outgoing'
    let nodes = all(bubbles).filter(el=>!el.parentElement.closest(bubbles))
    if(!nodes.length) nodes=all('[role=log] p,[data-testid*=message] p, [class*="chat-message"] p, [class*="ChatMessage"] p, [data-item-index] p, [data-index] p')
    if(!nodes.length) nodes=all('[data-testid=virtuoso-item-list] > [data-item-index], [role=log] > [role=listitem]')
    // Virtualized chat lists may store the newest row first.
    nodes.sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top)
    const turns=[]
    for(const node of nodes.slice(-12)) {
      if(node.closest('button,nav,dialog,[role=dialog],form,[contenteditable=true]')) continue
      const text=(node.querySelector('[data-message-content]')||node).innerText.trim().slice(-600)
      if(!text) continue
      let role='',alignment=''
      const author=node.querySelector('[data-message-author-role],[data-message-role],[data-sender-type],[data-sender],[data-is-mine]')
      for(let el=author||node;el && el!==document.body && el.getAttribute('role')!=='log';el=el.parentElement) {
        const d=el.dataset
        const tag=(d.messageAuthorRole||d.messageRole||d.senderType||d.sender||d.role||'').toLowerCase()
        if(/^(user|human|me|self|mine|player)$/.test(tag)||d.isMine==='true') role='me'
        else if(/^(assistant|character|bot|ai|other|partner)$/.test(tag)||d.isMine==='false') role='partner'
        else if(tag==='system') role='skip'
        else if(el.matches('.message-outgoing')) role='me'
        else if(el.matches('.message-incoming')) role='partner'
        if(role || el.matches('[data-item-index],[data-index]')) break
        if(!alignment && el.matches('.justify-end,.items-end,.self-end,.ml-auto')) alignment='me'
        if(!alignment && el.matches('.justify-start,.items-start,.self-start,.mr-auto')) alignment='partner'
      }
      role=role||alignment
      if(role!=='skip') turns.push({role:role||'unknown',text,id:node.dataset.messageId||'',busy:!!node.closest('[aria-busy=true],[data-streaming=true]')})
    }
    return turns.slice(-8)
  }
  function recent() {
    const last=history().at(-1)
    if(last) return last.role==='me'?'':last.text.slice(-250)
    const messages = all('[data-message-id], [role=log] p, [data-testid*=message] p')
    return messages.at(-1)?.innerText.trim().slice(-250) || ''
  }
  return {cast,fill,insert,recent,openForm,dialog,composer,history}
})()
