const AutoReplies=(()=>{
  let dispose
  function stop(){dispose?.();dispose=null}
  function start({token,name}) {
    stop()
    if(!ZetaPage.composer()) return false
    const host=document.createElement('div')
    document.body.append(host)
    const root=host.attachShadow({mode:'closed'})
    root.innerHTML=`<style>
      :host{all:initial;position:fixed;z-index:2147483646;color:#f6f5ff;font:13px/1.45 system-ui}
      section{padding:8px;background:#1b1927;border:1px solid #49445f;border-radius:16px;box-shadow:0 5px 20px #0004;max-height:35vh;overflow:auto}
      header{display:flex;align-items:center;gap:6px}strong{flex:1;color:#c1b1ff;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
      button{border:0;border-radius:9px;background:#302e40;color:inherit;padding:6px 9px;font:inherit;cursor:pointer}
      button:hover{background:#514970}main button{width:100%;margin-top:5px;text-align:left;overflow-wrap:anywhere}
      output{display:block;color:#d3d0e1;font-size:12px}
    </style><section><header><strong></strong><button>접기</button><button>끄기</button></header><output role="status"></output><main></main></section>`
    const [fold,off]=root.querySelectorAll('button')
    const main=root.querySelector('main'),status=root.querySelector('output')
    root.querySelector('strong').textContent='✦ '+name+' · 자동 추천'
    fold.onclick=()=>{
      main.hidden=!main.hidden
      fold.textContent=main.hidden?'펼치기':'접기'
    }
    off.onclick=()=>{stop();chrome.runtime.sendMessage({target:'stopAuto'}).catch(()=>{})}
    let last='',revision=0,stableAt=0,requested=false
    const seen=new Set()
    const signature=t=>JSON.stringify([t?.role,t?.text,t?.id,t?.busy])
    function tick(){
      if(document.hidden) return
      const input=ZetaPage.composer()
      host.hidden=!input
      if(!input) return
      const rect=input.getBoundingClientRect()
      const width=Math.min(520,innerWidth-16)
      host.style.width=width+'px'
      host.style.left=Math.max(8,Math.min(innerWidth-width-8,rect.left))+'px'
      const above=rect.top>innerHeight*.35+32
      host.style.top=above?'auto':Math.max(8,rect.bottom+8)+'px'
      host.style.bottom=above?Math.max(8,innerHeight-rect.top+8)+'px':'auto'
      const turns=ZetaPage.history()
      const latest=turns.at(-1)
      const next=signature(latest)
      if(next!==last){
        last=next
        revision++
        stableAt=Date.now()+1600
        requested=seen.has(next)
        main.replaceChildren()
        status.textContent=!latest||latest.role==='unknown'?'상대 대사를 드래그한 뒤 아래 버튼을 누르세요.':latest.role==='me'?'상대 답장을 기다려요.':'답장이 끝나길 기다려요.'
        if(requested) {
          status.textContent='이미 추천한 대사예요.'
          const again=document.createElement('button')
          again.textContent='다시 추천'
          again.onclick=()=>{again.remove();requested=false}
          main.append(again)
        }
        if(!latest||latest.role==='unknown') {
          const select=document.createElement('button')
          select.textContent='선택한 상대 대사로 추천'
          select.onpointerdown=e=>e.preventDefault()
          select.onclick=()=>{
            const text=getSelection().toString().trim().slice(-600)
            if(!text) return
            main.replaceChildren(select)
            render([{role:'partner',text}],++revision)
          }
          main.append(select)
        }
      }
      if(requested||latest?.role!=='partner'||latest.busy||Date.now()<stableAt) return
      requested=true
      seen.add(next)
      if(seen.size>32) seen.delete(seen.values().next().value)
      render(turns,revision)
    }
    async function render(turns,version){
      status.textContent='최근 대화에 맞춰 작성 중…'
      const data=await chrome.runtime.sendMessage({target:'recommend',token,turns:turns.map(({role,text})=>({role,text}))}).catch(()=>null)
      if(version!==revision || signature(ZetaPage.history().at(-1))!==last) return
      if(data?.expired) return stop()
      if(!data?.lines) {
        status.textContent=data?.error||'연결을 확인하세요.'
        const retry=document.createElement('button')
        retry.textContent='다시 추천'
        retry.onclick=()=>{retry.remove();render(turns,version)}
        main.append(retry)
        return
      }
      status.textContent=''
      for(const line of data.lines) {
        const b=document.createElement('button')
        b.textContent=line
        b.onclick=()=>{
          if(signature(ZetaPage.history().at(-1))!==last) return tick()
          if(!ZetaPage.insert(line)) {
            status.textContent='작성 중인 글을 유지했어요. 입력창과 글자 수를 확인하세요.'
            return
          }
          if(['me','partner'].includes(ZetaPage.history().at(-1)?.role)) main.replaceChildren()
          else main.querySelectorAll('button:not(:first-child)').forEach(el=>el.remove())
          status.textContent='입력했어요. 내용을 확인하고 직접 전송하세요.'
        }
        main.append(b)
      }
      if(main.hidden) status.textContent='추천 3개가 준비됐어요.'
    }
    const timer=setInterval(tick,500)
    dispose=()=>{revision++;clearInterval(timer);host.remove()}
    tick()
    return true
  }
  return {start,stop}
})()
