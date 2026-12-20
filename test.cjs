const test=require('node:test')
const assert=require('node:assert/strict')
const voice=require('./extension/voice.js')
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
