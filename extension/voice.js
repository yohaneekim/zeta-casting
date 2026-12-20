const Voice = (() => {
  function infer(text) {
    const tone = /존댓말|습니다|세요|해요|까요|군요|아요|어요/.test(text) ? '존댓말' : '반말'
    const style = /무뚝뚝|과묵|냉정|단호|시크/.test(text) ? '무심한'
      : /장난|능글|유쾌|ㅋㅋ|ㅎㅎ/.test(text) ? '장난스러운' : '다정한'
    return {tone, style}
  }

  function description(p) {
    return [p.bio, p.style + ' 말투로 ' + p.tone + '을 쓴다.',
      p.gesture && '특유의 행동 “' + p.gesture + '”',
      p.habit && '말버릇 “' + p.habit + '”',
      p.sample && '대사 예시 “' + p.sample + '”'].filter(Boolean).join('\n')
  }

  // Each row pairs casual and polite readings of the same intent.
  const scenes = [
    [/미안|사과|잘못했/, '사과', ['괜찮아.|괜찮아요.', '뭐가 그렇게 미안해?|뭐가 그렇게 미안해요?', '다음엔 먼저 말해 줘.|다음엔 먼저 말해 줘요.']],
    [/좋아해|좋아하|사랑해|고백|설레/, '고백', ['나도 같은 마음이야.|저도 같은 마음이에요.', '언제부터였어?|언제부터였어요?', '잠깐만. 얼굴 좀 보고 말할게.|잠깐만요. 얼굴 좀 보고 말할게요.']],
    [/경보|위험|도망|살려|쫓|괴물|공격|피해|다쳤/, '위기', ['내 뒤에 있어.|제 뒤에 있어요.', '혼자 움직일 수 있어?|혼자 움직일 수 있어요?', '셋에 뛰자. 하나, 둘…|셋에 뛰어요. 하나, 둘…']],
    [/같이|갈래|가자|함께|먹을래|만날래/, '제안', ['좋아. 같이 가자.|좋아요. 같이 가요.', '둘이서만 가는 거야?|둘이서만 가는 거예요?', '대신 다음엔 내가 정할게.|대신 다음엔 제가 정할게요.']],
    [/안녕|처음 뵙|반가|누구|이름/, '첫 만남', ['반가워.|반가워요.', '어떻게 불러 줄까?|어떻게 불러 드릴까요?', '우리 어디서 본 적 있지?|우리 어디서 본 적 있죠?']],
    [/힘들|울먹|눈물|슬퍼|외로|지쳤/, '위로', ['여기 있을게.|여기 있을게요.', '무슨 일 있었어?|무슨 일 있었어요?', '오늘은 좀 쉬자.|오늘은 좀 쉬어요.']],
    [/.*/, '탐색', ['일단 끝까지 들어 볼게.|일단 끝까지 들어 볼게요.', '왜 그렇게 생각해?|왜 그렇게 생각해요?', '이번엔 내 얘기도 들어 봐.|이번엔 제 얘기도 들어 봐요.']]
  ]
  function suggest(p, context) {
    const [,scene,lines] = scenes.find(([re]) => re.test(context))
    const cues = {
      '무심한':['시선을 돌리며','한쪽 눈썹을 올리며','짧게 숨을 내쉬며'],
      '장난스러운':['씩 웃으며','고개를 갸웃하며','한쪽 눈을 찡긋하며'],
      '다정한':['천천히 고개를 끄덕이며','눈을 맞추며','조심스레 손을 내밀며']
    }
    const polite = p.tone === '존댓말'
    const lead = {'무심한':'…', '장난스러운':polite?'어라,':'뭐야,', '다정한':polite?'있잖아요,':'있잖아,'}
    return {scene, lines: lines.map((pair,i) => {
      const prefix = i === 0 ? p.habit : i === 1 ? lead[p.style] : ''
      const name = scene === '첫 만남' && !i ? (polite?'제 이름은 ':'내 이름은 ') + p.name + '. ' : ''
      const cue = i===1 && p.gesture ? p.gesture : cues[p.style][i]
      return '*' + cue + '* ' + (prefix ? prefix+' ' : '') + name + pair.split('|')[Number(polite)]
    })}
  }
  function recast(line,old,name) {
    return old ? line.split(old).join(name) : line
  }
  return {infer, description, suggest,recast}
})()
if (typeof module !== 'undefined') module.exports = Voice
