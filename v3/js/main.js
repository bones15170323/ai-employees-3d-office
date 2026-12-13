import {markdown} from './markdown.js'
import {start} from './scene.js'
const $=s=>document.querySelector(s)
function el(parent,tag,text,cls){
  const node=document.createElement(tag)
  if(text)node.textContent=text
  if(cls)node.className=cls
  parent.append(node)
  return node
}
// Static demo (GitHub Pages): no backend. Use sample data and do not call /api,
// so no 404 or console error appears. If a real /api exists and demo mode is off, it is used.
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const demoRoster=[
 ['00_ceo','CEO・統括秘書'],['01_reception','受付・秘書'],['02_strategy','経営戦略'],
 ['03_marketing','マーケティング'],['04_sales','営業'],['05_ops','業務効率'],
 ['06_data','データ分析'],['07_hr','人事採用'],['08_ai','AI開発']
].map(([id,name])=>({id,name,status:'デモ',date:null,stale:false}))
function demoReply(body){
  const id=String(body?.employeeId||'')
  if(id.startsWith('01'))return {
    reply:['### 今日の予定（デモ表示）','受付がGoogleカレンダーを確認しました。','',
      '- **10:00–10:30**　朝会（チーム全体）','- **13:00–14:00**　セミナー資料の確認','- **16:00–16:30**　X記事の構成レビュー','',
      '午後の空き時間は **14:00–16:00** です。ここに集中作業を入れるのがおすすめです。','',
      '※これは静的デモ版のサンプル応答です。実際のカレンダーには接続していません。'].join('\n'),
    toolsUsed:[{name:'calendar_list_events',ok:true}],sources:[],pendingActions:[]
  }
  if(id.startsWith('00'))return {
    reply:['### Gemini Notebook のノート一覧（デモ表示）','CEOがGemini Notebookを確認しました。公開済みテーマのサンプルです。','',
      '1. **夢を叶える読書術**　目標に合う本を選び、読んだ内容を行動に落とし込むためのノート',
      '2. **プロンプト図書館**　仕事で使えるプロンプトをテーマ別にまとめたノート',
      '3. **AI×時短の活用術**　毎日の業務を時短するAI活用のノート','',
      '**おすすめ**：「夢を叶える読書術」に「今週やることを3つに絞って」と聞くと、読む本と行動がつながります。','',
      '※これは静的デモ版のサンプル応答です。実際のノートには接続していません。'].join('\n'),
    toolsUsed:[{name:'notebook_list',ok:true}],sources:[],pendingActions:[]
  }
  return {
    reply:['### デモ表示','ご相談ありがとうございます。「**'+String(body?.message||'').slice(0,40)+'**」について、担当ノートの知識をもとに整理します。','',
      '- まず目的と期限を確認します','- ノートの情報だけを根拠に案を出します','- 足りない情報は推測せず質問します','',
      '※これは静的デモ版のサンプル応答です。'].join('\n'),
    toolsUsed:[{name:'notebook_query',ok:true}],sources:[],pendingActions:[]
  }
}
async function demoApi(path,body){
  if(path==='employees')return structuredClone(demoRoster)
  if(path==='status')return {ok:true,mode:'demo',connections:{}}
  if(path==='pending-actions')return []
  if(path==='notebook/refresh-status')return demoRoster.map(e=>({name:e.name,status:'デモ（接続なし）'}))
  if(path==='chat'){
    // Keep the working state (overhead badge, light link, monitor glow) visible for a moment.
    await sleep(1200)
    return demoReply(body)
  }
  throw Error('デモ版では利用できません')
}
// This copy is published as static files, so start in demo mode (no /api request, no 404).
let staticDemo=true
async function api(path,body){
  if(staticDemo)return demoApi(path,body)
  try{
    const r=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
    if(!r.ok)throw Error('api '+r.status)
    return await r.json()
  }catch(err){
    staticDemo=true
    return demoApi(path,body)
  }
}
const employees=await api('employees')
for(const e of employees){
  const button=el($('#list'),'button')
  el(button,'img').id=e.id
  el(button,'span',e.name)
  button.onclick=()=>openChat(e.id)
}
const views=[
 ['overview','全体俯瞰','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'],
 ['lounge','受付ラウンジ','M5 12V7Q5 5 7 5H17Q19 5 19 7V12 M6 15H18V12a2 2 0 0 1 4 0v6H2v-6a2 2 0 0 1 4 0z M5 18v2M19 18v2'],
 ['desk','執務エリア','M3 4h18v12H3z M12 16v4M7 20h10'],
 ['meeting','会議室','M15 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6 20a6 6 0 0 1 12 0 M18 6q5 3 0 6m1 2q3 1 3 5M6 6q-5 3 0 6m-1 2q-3 1-3 5'],
 ['ceo','社長室','M4 21V3h14v18M2 21h20M14 12v1']
]
for(const [name,title,path] of views){
  const b=el($('nav'),'button')
  b.dataset.view=name
  b.setAttribute('aria-pressed',name==='overview')
  b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
  el(b,'span',title)
  b.onclick=()=>{closeChat();window.__office?.setCameraPreset(name)}
}
async function init(){
  const office=await start(employees,openChat)
  window.__office={...office,openChat}
  if(!chat.hidden)office.focusEmployee(active.id)
  $('#loading').remove()
  window.__officeReady=true
}
const directory=(await fetch('./data/employees.json').then(r=>r.json())).employees
const roster=$('#roster'),chat=$('#chat'),log=$('#log'),form=$('form'),input=$('textarea'),settings=$('#settings')
const compact=matchMedia('(max-width: 760px)')
let active,status
function collapse(value){
  roster.classList.toggle('collapsed',value)
  $('#team').setAttribute('aria-expanded',!value)
}
collapse(compact.matches)
compact.onchange=()=>collapse(compact.matches)
$('#team').onclick=()=>{
  if(compact.matches)closeChat()
  settings.hidden=true
  collapse(!roster.classList.contains('collapsed'))
}
for(const e of employees){
  e.history=[]
  e.thread=document.createElement('div')
  e.role=directory.find(d=>d.id==='E'+e.id.slice(0,2))?.role||'各部門の情報を整理し、判断が必要な点と優先順位をお伝えします。'
  el(e.thread,'p',e.role,'role')
}
function openChat(id){
  const e=employees.find(e=>[e.id,e.id.slice(0,2),'E'+e.id.slice(0,2),e.id.slice(3)].includes(id))
  if(!e)return
  if(active)active.draft=input.value
  active=e
  chat.hidden=false
  settings.hidden=true
  if(compact.matches)collapse(true)
  for(const emp of employees)document.getElementById(emp.id).parentNode.classList.toggle('selected',emp===e)
  $('#chat strong').textContent=e.name
  log.replaceChildren(e.thread)
  input.value=e.draft||''
  form.querySelector('button').disabled=!!e.busy
  log.scrollTop=log.scrollHeight
  window.__office?.focusEmployee(e.id)
  if(!compact.matches)input.focus()
}
function closeChat(){
  if(!chat.hidden)window.__office?.restorePreset()
  chat.hidden=true
  $('.selected')?.classList.remove('selected')
}
$('#close').onclick=closeChat
document.onkeydown=e=>{if(e.key==='Escape'){closeChat();settings.hidden=true}}
const labels={gmail_create_draft:'Gmail 下書き',calendar_create_event:'予定作成',sheets_append_rows:'Sheets 追記',notebook_create_source:'Notebook 追加'}
const pending=new Map()
function approval(a){
  if(pending.has(a.actionId))return
  const e=employees.find(e=>e.id===a.employeeId)
  const title=e.name+' ・ '+(labels[a.name]||a.name)
  const card=el(e.thread,'article')
  pending.set(a.actionId,a)
  el(card,'b',title+'・承認待ち')
  for(const [k,v] of Object.entries(a.args)){
    const label={to:'宛先',subject:'件名',body:'本文',rows:'追記内容',range:'範囲',summary:'予定',start:'開始',end:'終了',title:'タイトル',content:'内容',id:'シートID'}[k]
    el(card,'p',(label||k)+'　'+(typeof v==='string'?v:JSON.stringify(v)))
  }
  const buttons=el(card,'div')

  const deadline=a.expiresAt-performance.timeOrigin
  let expire=requestAnimationFrame(checkExpiry)
  function checkExpiry(now){
    if(now<deadline){
      expire=requestAnimationFrame(checkExpiry)
      return
    }
    if(!pending.delete(a.actionId))return
    card.querySelector('b').textContent=title+'・期限切れ'
    buttons.remove()
  }
  for(const decision of ['approve','reject']){
    const approve=decision==='approve'
    el(buttons,'button',approve?'承認':'却下').onclick=async()=>{
      for(const b of buttons.children)b.disabled=true
      try{
        const result=await api('approve-action',{actionId:a.actionId,decision})
        if(result.authorize){
          location.assign(result.authorize)
          return
        }
        card.querySelector('b').textContent=title+(approve?'・承認済み':'・却下済み')
        buttons.remove()
        cancelAnimationFrame(expire)
        pending.delete(a.actionId)
      }catch(error){
        cancelAnimationFrame(expire)
        pending.delete(a.actionId)
        card.querySelector('b').textContent=title+'・要確認'
        buttons.textContent=error.message+' 処理状況を確認してください。'
      }
    }
  }
}
form.onsubmit=async event=>{
  event.preventDefault()
  const e=active,message=input.value.trim()
  if(!message||e.busy)return
  input.value=''
  e.busy=true
  window.__office?.focusEmployee(e.id)
  window.__office?.talk(e.id)
  form.querySelector('button').disabled=true
  el(e.thread,'p',message,'mine')
  window.__office?.beginWork(e.id)
  const answer=el(e.thread,'div','回答を準備中…','reply')
  log.scrollTop=log.scrollHeight
  const atBottom=()=>log.scrollHeight-log.scrollTop-log.clientHeight<80
  let follow=true
  try{
    const result=await api('chat',{employeeId:e.id,message,history:e.history.slice(-12)})
    e.history.push({role:'user',text:message},{role:'model',text:result.reply})
    follow=atBottom()
    answer.innerHTML=markdown(result.reply)
    if(!status)await statusReady
    window.__office?.endWork(e.id,result.toolsUsed,status?.mode,result.pendingActions.length)
    if(result.toolsUsed.length){
      const chips=document.createElement('div')
      const label=status?.mode==='live'?'　実データ取得':status?.mode==='mock'?'　モック応答':status?.mode==='demo'?'　デモ表示':''
      for(const t of result.toolsUsed)el(chips,'small',t.ok?'✓ '+t.name+label:'失敗 '+t.name,'badge')
      answer.prepend(chips)
    }
    if(result.sources.length){
      const sources=el(e.thread,'details')
      el(sources,'summary','参照元（'+result.sources.length+'）')
      for(const s of result.sources){
        const item=el(sources,'div',s.title||s.type)
        if(/^https?:\/\//i.test(s.url)){
          const link=el(item,'a',' ↗')
          link.href=s.url;link.target='_blank';link.rel='noopener noreferrer'
        }
      }
    }
    result.pendingActions.forEach(approval)
  }catch(error){
    follow=atBottom()
    window.__office?.endWork(e.id)
    answer.textContent=error.message
    if(active===e&&!input.value)input.value=message
  }finally{
    e.busy=false
    window.__office?.talk(e.id)
    if(active===e){
      form.querySelector('button').disabled=false
      if(follow)log.scrollTop=log.scrollHeight
    }
  }
}
input.onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!compact.matches){
    e.preventDefault()
    form.requestSubmit()
  }
}
$('#status').onclick=()=>{
  settings.hidden=!settings.hidden
  if(settings.hidden)return
  if(compact.matches)collapse(true)
  settings.replaceChildren()
  el(settings,'strong','接続状態')
  const states={connected:'接続済み',reachable:'応答あり',unavailable:'未接続',mock:'モック'}
  for(const [service,state] of Object.entries(status?.connections||{})){
    el(settings,'p',service+'　'+(states[state]||state))
  }
  el(settings,'button','ナレッジ更新チェック').onclick=async event=>{
    const b=event.currentTarget
    b.disabled=true
    try{
      const data=await api('notebook/refresh-status',{})
      b.textContent='確認済み'
      for(const e of data)el(settings,'div',e.name+'　'+e.status)
    }catch(err){b.textContent=err.message}
  }
  for(const a of pending.values())el(settings,'button','承認待ち　'+employees.find(e=>e.id===a.employeeId)?.name+' ・ '+labels[a.name]).onclick=()=>openChat(a.employeeId)
}
const statusReady=api('status').then(data=>{
  status=data
  $('#status').textContent=data.mode==='demo'?'デモ版':data.mode==='mock'?'モック':'本番'
  if(data.oauth.access&&!data.oauth.expired)$('#connect a').textContent='Google 再接続'
}).catch(()=>$('#status').textContent='デモ版')
api('pending-actions').then(actions=>{
  actions.forEach(approval)
  if(location.hash==='#pending'&&actions.length)openChat(actions[0].employeeId)
}).catch(()=>$('#status').title='承認一覧の取得に失敗しました')
init().catch(err=>{
  $('#loading').textContent='3D表示に失敗しました。社員一覧から会話できます。'
  console.error(err)
})
