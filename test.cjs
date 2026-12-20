const test=require('node:test')
const assert=require('node:assert/strict')
const voice=require('./extension/voice.js')
const replies=require('./extension/replies.js')
test('말버릇보다 질문 의도를 우선한다',()=>{
  for(const [text,scene] of [['무슨 음식을 좋아해?', '취향'],['*얼굴을 붉히며* 내일 몇 시에 만날래?', '시간 약속'],['미안한데 어디서 만날까?', '장소 약속'],['같이 뭐 먹을래?', '식사'],['다쳤어?', '안부']])
    assert.equal(voice.suggest(p,text).scene,scene)
})
test('최근 대화 8개와 배역만 포함하고 내 발화나 불명확한 화자에는 요청하지 않는다',()=>{
  const turns=Array.from({length:10},(_,i)=>({role:i%2?'partner':'me',text:'대화'+i,id:'secret'}))
  const data=JSON.parse(replies.request({...p,extra:'secret'},turns).contents[0].parts[0].text)
  assert.equal(data.dialogue.length,8)
  assert.deepEqual(data.dialogue[0],{role:'me',text:'대화2'})
  assert.equal(data.character.name,p.name)
  assert.ok(!JSON.stringify(data).includes('secret'))
  for(const role of ['me','unknown']) assert.throws(()=>replies.request(p,[{role,text:'안녕'}]))
})
test('Gemini 후보 세 개만 허용하고 API 키를 본문에 넣지 않는다',async t=>{
  let lines=['역에서 보자.','역 앞은 어때?','역으로 갈게.']
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(options.headers['x-goog-api-key'],'fake')
    assert.ok(!options.body.includes('fake'))
    return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(lines)}]}}]})
  })
  const run=()=>replies.generate(p,[{role:'partner',text:'어디서 만날래?'}],'fake')
  assert.deepEqual(await run(),lines)
  lines[1]=lines[0]
  await assert.rejects(run(),/format/)
  lines=[]
  await assert.rejects(run(),/format/)
})
const p={name:'윤슬',bio:'무뚝뚝한 탐정',habit:'글쎄,',tone:'반말',style:'무심한'}
test('제안보다 경보를 우선하고 고유 행동을 반영',()=>{
 const result=voice.suggest({...p,gesture:'손목시계를 보며'},'경보야! 같이 갈래?')
 assert.equal(result.scene,'위기')
 assert.match(result.lines[1],/손목시계/)
})
test('공개 설정과 예시로 말투 추정',()=>assert.deepEqual(voice.infer('무뚝뚝한 탐정. 괜찮아요'),{style:'무심한',tone:'존댓말'}))
test('설명에 설정과 말버릇 포함',()=>assert.match(voice.description(p),/탐정[\s\S]+글쎄/))
for(const [text,scene] of [['미안해','사과'],['좋아해','고백'],['위험해 같이 도망가','위기'],['함께 가자','제안'],['누구야','첫 만남'],['너무 힘들어','위로'],['','탐색']]){
 test(scene,()=>{
   const r=voice.suggest(p,text)
   assert.equal(r.scene,scene)
   assert.equal(new Set(r.lines).size,3)
   assert.ok(r.lines[0].includes(p.habit))
   assert.notDeepEqual(r.lines,voice.suggest({...p,tone:'존댓말'},text).lines)
 })
}
const summary=require('./extension/summary.js')
test('자동 추천은 동의한 탭과 방에만 연결되고 종료 시 키를 지운다',async()=>{
  const session={}
  let listener,token,active=true,calls=0
  const event={addListener(){}}
  const chrome={
    storage:{session:{
      async set(data){Object.assign(session,data)},
      async get(key){return {[key]:session[key]}},
      async remove(key){delete session[key]}
    }},
    runtime:{getURL:p=>'extension://local/'+p,onMessage:{addListener(fn){listener=fn}}},
    tabs:{onRemoved:event,onUpdated:event,async sendMessage(tab,msg){
      assert.equal(tab,1)
      assert.ok(!JSON.stringify(msg).includes('secret'))
      if(msg.checkAuto) return active
      if(msg.action==='startAuto') token=msg.token
      return true
    }}
  }
  const context={chrome,crypto:require('node:crypto'),importScripts(){},AbortController,AbortSignal,
    Replies:{generate:async()=>{calls++;return ['가','나','다']}}}
  require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('./extension/relay.js'),'utf8'),context)
  const frame={origin:'https://frame.pingpong.ai',frameId:2,tab:{id:1}}
  const send=(msg,from=frame)=>new Promise(resolve=>listener(msg,from,resolve))
  const task={tab:1,url:'https://zeta-ai.io/ko/rooms/a',documentId:'test',profile:p}
  assert.ok(await send({target:'enable',task,key:'secret'},{url:chrome.runtime.getURL('auto.html')+'#test'}))
  const msg={target:'recommend',token,turns:[{role:'partner',text:'안녕'}]}
  assert.ok((await send(msg,{...frame,tab:{id:2}})).expired)
  assert.equal((await send(msg)).lines.length,3)
  active=false
  assert.ok((await send(msg)).expired)
  await send({target:'stopAuto'})
  assert.deepEqual(session,{})
  assert.equal(calls,1)
})
test('이전 이름을 지정한 경우에만 추천 문장 변경',()=>{
 assert.equal(voice.recast('@서하: 서하의 노트','서하','윤슬'),'@윤슬: 윤슬의 노트')
 assert.equal(voice.recast('안녕','','윤슬'),'안녕')
})
test('Gemini 요청 범위와 결과 검사 (모의 응답)',async t=>{
 let request
 t.mock.method(globalThis,'fetch',async(url,options)=>{
   request={url,options}
   return Response.json({candidates:[{content:{parts:[{text:'관찰력이 좋은 탐정.'}]}}]})
 })
 assert.equal(await summary.cloud('탐정','fake'),'관찰력이 좋은 탐정.')
 assert.equal(new URL(request.url).hostname,'generativelanguage.googleapis.com')
 assert.equal(request.options.headers['x-goog-api-key'],'fake')
 assert.ok(!request.options.body.includes('fake'))
 assert.ok(request.options.body.includes('탐정'))
})
test('API 실패 시 오류 전달',async t=>{
 t.mock.method(globalThis,'fetch',async()=>new Response('',{status:429}))
 await assert.rejects(summary.cloud('탐정','fake'),/HTTP 429/)
})
