;(async () => {
  const demo = !globalThis.chrome?.runtime?.id
  const storage = demo ? {
    get: async () => JSON.parse(localStorage.getItem('casting-demo') || '{}'),
    set: async data => localStorage.setItem('casting-demo', JSON.stringify(data))
  } : chrome.storage.local
  const host = document.createElement('div')
  document.body.append(host)
  const root = host.attachShadow({mode:demo?'open':'closed'})
  root.innerHTML = `
  <style>
    :host{all:initial;position:fixed;right:16px;bottom:96px;z-index:2147483647;color:#f6f5ff;font:14px/1.5 system-ui,sans-serif;color-scheme:dark}
    *{box-sizing:border-box} [hidden]{display:none!important}
    section{width:min(356px,calc(100vw - 32px));max-height:calc(100dvh - 116px);overflow:auto;background:#191923;border:1px solid #403e50;border-radius:22px;box-shadow:0 15px 55px #0006;padding:18px;scrollbar-width:thin}
    header,nav{display:flex;align-items:center;gap:7px} header{justify-content:space-between;color:#c5b6ff;letter-spacing:2px;font-size:12px}
    h2{font-size:21px;margin:14px 0 4px;letter-spacing:-.8px;overflow-wrap:anywhere}
    p,small{color:#b8b7c9;font-size:12px;white-space:pre-line;overflow-wrap:anywhere}
    button,input,textarea,select{font:inherit;color:inherit;background:#2a2938;border:1px solid transparent;border-radius:11px;padding:10px 12px;min-width:0}
    button{cursor:pointer;font-weight:600;overflow-wrap:anywhere}button:hover{background:#423e58}button:focus-visible{outline:2px solid #bdaaff}
    input,textarea,select,main>button{width:100%;margin:5px 0}textarea{resize:vertical}label{display:block;color:#d9d6eb;font-size:13px;margin-top:8px}
    nav>*{flex:1}nav{margin:8px 0}header button{padding:4px 10px}
    .primary{background:#c1b1ff;color:#201835}.primary:hover{background:#d3c9ff}
    #open{border-radius:30px;padding:12px 19px;box-shadow:0 6px 25px #0004}
    .line{text-align:left;font-weight:400}.line small{display:block;color:#c4afff;margin-bottom:4px;font-weight:bold}
    output{display:block;color:#a7ecd4;font-size:13px;margin-top:10px}output:empty{display:none}
    details{margin-top:12px}summary{cursor:pointer;color:#c1b1ff}
  </style>
  <button id="open" class="primary">✦ 캐스팅</button>
  <section hidden aria-label="캐스팅">
    <header><b>✦ CASTING</b><button id="close" aria-label="닫기">✕</button></header>
    <nav><button id="new">＋ 프로필 만들기</button><button id="list">내 배역</button></nav>
    <main></main><output role="status"></output>
  </section>`
  const $ = sel => root.querySelector(sel)
  const main = $('main')
  const notify = text => { $('output').textContent = text }
  const selection = () => window.getSelection()?.toString().trim() || ''
  const room = () => /\/rooms\/[^/]+/.test(location.pathname)
  async function scene(action,line) {
    if(demo || !room()) return null
    try {return await chrome.runtime.sendMessage({target:'scene',action,line})}
    catch {return null}
  }
  let selected = '', current, profiles = [], page = location.href
  const stopAuto=()=>chrome.runtime.sendMessage({target:'stopAuto'}).catch(()=>false)
  if(!demo) chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
    if(msg.checkAuto) {
      const ok=room() && msg.checkAuto===location.href && profiles.some(p=>JSON.stringify(p)===JSON.stringify(msg.profile))
      if(ok && msg.opening) close()
      reply(ok)
    }
  })
  function show(html) {
    main.innerHTML = html // static templates only
    notify('')
    $('section').scrollTop = 0
  }
  function button(text,handler,cls='') {
    const b = document.createElement('button')
    b.textContent = text
    b.className = cls
    b.onclick = handler
    main.append(b)
    return b
  }
  async function save(next) {
    try {
      await storage.set({profiles:next})
      if(!demo && room()) await stopAuto()
      profiles = next
      return true
    } catch {notify('저장하지 못했어요. 페이지를 새로고침해 주세요.');return false}
  }
  async function create() {
    const cast = ZetaPage.cast()
    if(!cast.length && room()) {
      const data=await scene('read')
      show('<h2>이 방의 캐릭터</h2><p>작품 소개를 열고 캐스팅에서 등장인물을 골라 주세요. 원하는 대사를 드래그했다면 바로 시작할 수도 있어요.</p>')
      button('작품 소개 열기',()=>{
        const plot=document.querySelector('button[aria-label="Open plot profile"]')
        if(!plot) return notify('상단 작품명을 눌러 소개를 열어 주세요.')
        close()
        plot.click()
      },'primary')
      button('대사로 시작하기',()=>edit({sample:(data?.selected||selected).slice(0,180)}))
      return
    }
    if(!cast.length) return edit({sample:selected.slice(0,180)})
    show('<h2>누구로 플레이할까요?</h2><p>공개된 캐릭터 소개에서 설정을 가져와요.</p>')
    cast.forEach(p => button(p.name,()=>edit(p),'line'))
    button('직접 입력하기',()=>edit({sample:selected.slice(0,180)}),'primary')
  }
  function edit(p) {
    show(`<h2>배역 프로필</h2>
      <p>작품 소개에서 가져오거나, 대화방에서 대사를 드래그한 뒤 아래 버튼을 누르세요.</p>
      <label>이름<input id="name" autocomplete="off" placeholder="예시 · 서하"></label>
      <label>캐릭터 설정<textarea id="bio" rows="4" placeholder="직업, 성격, 새 세계에서도 지키고 싶은 특징"></textarea></label>
      <nav><button id="compress">AI 설정 요약</button><button disabled id="undo">원문 복원</button></nav>
      <button type="button" id="gemini">Gemini로 요약하기 ↗</button>
      <small id="status" role="status">Chrome 내장 AI로 요약해요. 미지원 시 AI용 요청문을 만들 수 있어요.</small>
      <label>대표 대사<textarea id="sample" rows="2" maxlength="180"></textarea></label>
      <nav><button id="capture">선택한 대사 가져오기</button><button id="guess">말투 추정</button></nav>
      <nav><select id="style" aria-label="성격"><option>다정한</option><option>무심한</option><option>장난스러운</option></select>
      <select id="tone" aria-label="말투"><option>반말</option><option>존댓말</option></select></nav>
      <label>말버릇<input id="habit" placeholder="예시 · 글쎄," maxlength="30"></label>
      <label>특유의 행동<input id="gesture" placeholder="예시 · 손목시계를 흘깃 보며" maxlength="60"></label>
      <p>이 브라우저의 캐스팅에 저장돼요.</p>`)
    const keys = ['name','bio','sample','style','tone','habit','gesture']
    const data = {...Voice.infer([p.bio,p.sample].join(' ')), ...p}
    keys.forEach(k => $('#'+k).value = data[k] || '')
    $('#guess').onclick = () => {
      const v = Voice.infer($('#bio').value+' '+$('#sample').value)
      $('#style').value = v.style
      $('#tone').value = v.tone
      count()
      notify('설정과 대사의 단어로 추정했어요. 원하는 말투로 조정하세요.')
    }
    $('#capture').onclick = async () => {
      selected=(await scene('read'))?.selected || selected
      if(!selected) return notify('제타 화면에서 대사를 먼저 드래그하세요.')
      $('#sample').value = selected.slice(0,180)
      $('#guess').click()
    }
    const counter=document.createElement('small')
    main.append(counter)
    const values=()=>Object.fromEntries(keys.map(k=>[k,$('#'+k).value.trim()]))
    function count(){counter.textContent='설명 '+Voice.description(values()).length+' / 1000'}
    keys.forEach(k=>$('#'+k).oninput=count)
    count()
    const bio=$('#bio'), undo=$('#undo'), status=$('#status')
    $('#gemini').hidden=demo
    $('#gemini').onclick=async()=>{
      if(!bio.value.trim()) return status.textContent='캐릭터 설정을 먼저 입력하세요.'
      original=bio.value
      undo.disabled=false
      status.textContent='열린 확장 창에서 설정을 확인하세요. 완료 후 이곳에 요약이 표시됩니다.'
      const task=await chrome.runtime.sendMessage({target:'summary',text:original}).catch(()=>null)
      if(!task?.id) return status.textContent='요약 창을 열지 못했어요.'
      function apply(result,sender,reply) {
        if(result.id!==task.id) return
        cleanup()
        if(bio.value!==original || !bio.isConnected) {
          status.textContent='설정이 변경되어 요약을 적용하지 않았어요.'
          return reply(false)
        }
        bio.value=result.text
        count()
        status.textContent='Gemini 요약을 검토하고 저장하세요.'
        reply(true)
      }
      function cleanup(){chrome.runtime.onMessage.removeListener(apply)}
      chrome.runtime.onMessage.addListener(apply)
      setTimeout(cleanup,600000)
    }
    let original=''
    undo.onclick=()=>{bio.value=original;undo.disabled=true;count();status.textContent='원문을 복원했어요.'}
    $('#compress').onclick=async e=>{
      const b=e.currentTarget
      const input=bio.value.trim()
      if(!input) return status.textContent='캐릭터 설정을 먼저 입력하세요.'
      const request=Summary.prompt(input)
      b.disabled=true
      status.textContent='기기에서 요약 중…'
      try {
        const result=await Summary.generate(request)
        if(input!==bio.value.trim()) return status.textContent='설정이 변경되어 요약을 적용하지 않았어요.'
        original=input
        bio.value=result
        undo.disabled=false
        count()
        status.textContent='AI 요약을 확인하고 필요하면 수정하세요.'
      } catch {
        status.textContent='한국어 내장 AI를 사용할 수 없어요. 요청문을 복사해 원하는 생성형 AI에 붙여넣고, 결과를 설정에 넣으세요.'
        b.textContent='AI 요청문 복사'
        b.onclick=async()=>{
          original=bio.value
          undo.disabled=false
          try {await navigator.clipboard.writeText(Summary.prompt(original));status.textContent='설정과 요약 요청문을 복사했어요. 외부 AI에 붙여넣기 전에 개인정보를 확인하세요.'}
          catch {status.textContent='클립보드 접근을 허용해 주세요.'}
        }
      } finally {b.disabled=false}
    }
    button(p.id?'수정 저장':'내 배역에 저장',async()=>{
      const item = values()
      if(!item.name || !(item.bio || item.sample)) return notify('이름과 설정 또는 대표 대사를 입력해 주세요.')
      item.id = p.id || crypto.randomUUID()
      if(await save([item,...profiles.filter(x=>x.id!==item.id)])) {
        detail(item)
        notify('캐스팅에 저장했어요. 다른 방에서 내 배역을 열어 보세요.')
      }
    },'primary')
  }
  function list() {
    show('<h2>내 배역</h2><p></p>')
    $('p').textContent = profiles.length ? '이 방에서 연기할 배역을 고르세요.' : '아직 저장한 배역이 없어요.'
    profiles.forEach(p=>button(p.name+'  ·  '+p.style+' '+p.tone,()=>detail(p),'line'))
    if(!profiles.length) button('첫 프로필 만들기',create,'primary')
  }
  async function copy(text) {
    try {await navigator.clipboard.writeText(text);notify('복사했어요. 원하는 위치에 붙여넣으세요.')}
    catch {notify('복사 권한이 없어요. 텍스트를 직접 선택해 주세요.')}
  }
  function detail(p) {
    current = p.id
    show(`<h2></h2><small></small>
      <nav id="auto"><button id="enable">자동 추천 켜기</button><button id="disable">끄기</button></nav>
      <details open><summary>제타 프로필로 옮기기</summary>
      <p>제타에서 새 대화 프로필을 열고 빈칸을 채운 뒤, 저장하고 해당 배역을 선택하세요.</p>
      <nav><button id="fill" class="primary">이름과 설명 채우기</button></nav>
      <nav><button id="cn">이름 복사</button><button id="cb">설명 복사</button></nav>
      <textarea readonly rows="3" aria-label="프로필 설명"></textarea></details>
      <button class="primary" id="native">⚡ 제타 답변 추천 위치 보기</button>
      <small id="hint">제타에서 이 배역을 적용한 뒤 무료 여부를 확인하고 번개를 누르세요.</small>
      <div id="import"><nav><input id="oldName" placeholder="이전 이름 (선택)" aria-label="이전 이름"><button id="choices">제타 후보 가져오기</button></nav></div>
      <label>상대의 마지막 말<input id="context" placeholder="예시 · 나랑 같이 갈래?"></label>
      <nav><button id="read">선택한 문장</button><button id="suggest">로컬 대사 추천</button></nav>
      <small id="scene"></small><div id="results"></div>
      <nav><button id="edit">편집</button><button id="delete">삭제</button></nav>`)
    $('h2').textContent=p.name
    $('small').textContent=p.style+' '+p.tone
    $('#auto').hidden=demo||!room()
    $('#enable').onclick=async()=>{
      const ok=await chrome.runtime.sendMessage({target:'setupAuto',profile:p}).catch(()=>false)
      notify(ok?'전용 창에서 Gemini 키를 입력하세요.':'설정 창을 열지 못했어요.')
    }
    $('#disable').onclick=async()=>notify(await stopAuto()?'자동 추천을 껐어요.':'새로고침해 주세요.')
    $('#native').hidden=$('#hint').hidden=!room()
    $('#import').hidden=!room()
    $('#choices').onclick=async()=>{
      const choices=await scene('choices')
      if(!choices?.length) return notify('제타 번개를 눌러 답변 3개가 보일 때 다시 시도하세요. 직접 선택도 가능해요.')
      const old=$('#oldName').value.trim()
      const lines=choices.map(line=>Voice.recast(line,old,p.name))
      renderLines('제타 추천 · 이름과 조사를 확인하세요',lines,true)
    }
    $('#native').onclick=async()=>{
      $('details').open=false
      const found=await scene('highlight')
      $('#hint').textContent=found?'강조된 번개 버튼을 직접 누르세요. 무료 표시가 없으면 피스가 들 수 있어요.':'입력창 왼쪽 번개 버튼을 확인하세요. 무료 표시가 없으면 피스가 들 수 있어요.'
    }
    $('textarea').value=Voice.description(p)
    $('#cn').onclick=()=>copy(p.name)
    $('#cb').onclick=()=>copy(Voice.description(p))
    $('#fill').textContent='새 프로필 열고 채우기'
    $('#fill').onclick=async e=>{
      const b=e.currentTarget
      b.disabled=true
      if(room() && !ZetaPage.dialog()) {
        notify('새 대화 프로필을 여는 중…')
        await ZetaPage.openForm()
      }
      b.disabled=false
      const message=ZetaPage.fill(p)
      if(!demo && message.startsWith('제타에서 이름')) close()
      else notify(message)
    }
    $('#edit').onclick=()=>edit(p)
    $('#delete').onclick=async()=>{
      if(confirm(p.name+' 배역을 캐스팅에서 삭제할까요?') && await save(profiles.filter(x=>x.id!==p.id))) {
        current=null
        list()
      }
    }
    $('#context').value=ZetaPage.recent()
    const context=$('#context')
    scene('read').then(data=>{if(!context.value && data?.recent) context.value=data.recent})
    $('#read').onclick=async()=>{
      selected=(await scene('read'))?.selected || selected
      if(!selected) return notify('상대 말을 드래그한 다음 눌러 주세요.')
      $('#context').value=selected.slice(-250)
      $('#suggest').click()
    }
    $('#suggest').onclick=()=>{
      const {scene:category,lines}=Voice.suggest(p,$('#context').value)
      renderLines(category,lines,false)
    }
    function renderLines(category,lines,native) {
      notify('')
      $('details').open=false
      $('#scene').textContent=category+' · 누르면 빈 입력창에 넣거나 복사해요.'
      $('#results').replaceChildren()
      lines.forEach((line,i)=>{
        const b=button(line,async()=>{
          if(room() ? await scene('insert',line) : demo && ZetaPage.insert(line)) close()
          else copy(line)
        },'line')
        const label=document.createElement('small')
        label.textContent=native ? '제타 추천 '+(i+1) : ['받아주기','되묻기','전환하기'][i]
        b.prepend(label)
        b.style.cssText='width:100%;margin-top:7px'
        $('#results').append(b)
      })
    }
  }
  function close() {
    $('section').hidden=true
    $('#open').hidden=false
    selected=''
  }
  host.addEventListener('pointerdown',()=>{if(selection()) selected=selection()})
  root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')close()})
  $('#close').onclick=close
  $('#new').onclick=create
  $('#list').onclick=list
  $('#open').onclick=async()=>{
    $('section').hidden=false
    $('#open').hidden=true
    try {profiles=(await storage.get('profiles')).profiles || []}
    catch {notify('저장소를 열 수 없어요. 페이지를 새로고침하세요.');return}
    const active=profiles.find(p=>p.id===current)
    if(active) detail(active)
    else if(profiles.length) list()
    else create()
  }
  setInterval(()=>{
    if(page!==location.href){if(!demo) stopAuto();page=location.href;current=null;close();show('')}
    const parent=demo ? document.body : ZetaPage.dialog() || document.body
    if(host.parentNode!==parent) parent.append(host)
  },400)
  if(demo) $('#open').click()
})()
