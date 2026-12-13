import './icons.js';
import {createWorld} from './world.js';
import {defaults,modes,validate,sync,assign,ask,runTask,testConnection,delay} from './services.js';

const $=s=>document.querySelector(s);
const storage='ai-office-v2.settings';
const config=$('#config'),form=$('#config form'),fields=form.elements,drawer=$('#drawer'),chat=$('#dialogue');
let settings={...defaults},world,roster,skipped=false,speaker=null,sequence=0,drawerType,noticeTimer,typing,recognition;
let tasks=[],logs=[],syncing=false,assigning=0;
const pending=new Set();
const employee=id=>roster.employees.find(e=>e.id===id);
const api=window.__office={
  ready:false,loadedModels:0,introProgress:0,
  skipIntro(){skipped=true;if(world&&!api.ready)world.finish()},
  getState(){return {mode:settings.mode,chatOpen:!!speaker,...world?.state()}},
  teleportNear:id=>world?.teleportNear(id),talkTo,sendGlobal,openSettings,setView:v=>world?.setView(v)
};
$('#skip').onclick=api.skipIntro;
function element(parent,tag,text,cls){
  const child=document.createElement(tag);child.textContent=text;
  if(cls)child.className=cls;parent.append(child);return child;
}
function notice(text,task=null,ms=4300){
  clearTimeout(noticeTimer);
  $('#notice span').textContent=text;$('#notice').hidden=false;
  $('#listen').hidden=!task;
  $('#listen').onclick=()=>talkTo(task.employeeId,task);
  if(ms)noticeTimer=setTimeout(hideNotice,ms);
}
function hideNotice(){clearTimeout(noticeTimer);$('#notice').hidden=true}
$('#notice button:last-child').onclick=hideNotice;
function refresh(){
  world?.update(tasks);
  $('#tasks b').hidden=!tasks.some(t=>t.status==='報告あり');
  $('#currentMode').textContent=modes[settings.mode];
  if(drawer.open)drawItems();
}
function addSources(parent,reply){
  if(reply.queries?.length)element(parent,'small','検索語　'+reply.queries.join('、'));
  let first=true;
  for(const src of reply.sources||[]){
    if(!/^https?:\/\//i.test(src.url))continue;
    if(first){element(parent,'small','出典');first=false}
    const link=element(parent,'a',src.title||src.url);link.href=src.url;link.target='_blank';link.rel='noopener noreferrer';
  }
  if(reply.note)element(parent,'small',reply.note);
}
function completeText(){
  if(!typing)return;
  clearInterval(typing.timer);
  typing.node.textContent=typing.text;typing=null;
  $('#transcript').scrollTop=$('#transcript').scrollHeight;
}
function bubble(parent,entry,animate=false){
  const div=element(parent,'div','','message '+entry.role);
  const node=element(div,'span',entry.text);
  addSources(div,entry);
  if(animate){
    const chars=Array.from(entry.text);let i=0;node.textContent='';
    const timer=setInterval(()=>{
      i+=Math.max(1,Math.ceil(chars.length/190));node.textContent=chars.slice(0,i).join('');
      parent.scrollTop=parent.scrollHeight;if(i>=chars.length)completeText();
    },19);
    typing={node,text:entry.text,timer};
  }
}
function showChat(animate=false){
  completeText();if(!speaker)return;
  const out=$('#transcript'),e=employee(speaker);
  out.replaceChildren();
  const history=logs.filter(item=>item.id===speaker);
  if(!history.length)bubble(out,{role:'model',text:'社長、'+e.name+'です。'+e.skills+'をお手伝いします。'});
  history.forEach((item,i)=>bubble(out,item,animate&&i===history.length-1));
  const busy=pending.has(speaker);
  if(busy)element(out,'div','考え中…','thinking');
  $('#direct .send').disabled=busy;
  out.scrollTop=out.scrollHeight;
}
$('#transcript').onclick=completeText;
function record(id,role,text,reply={}){
  logs.push({sources:reply.sources,queries:reply.queries,note:reply.note,id,role,text});
}
function closeChat(){
  completeText();stopSpeech();speaker=null;chat.hidden=true;
  document.body.classList.remove('talking');$('#message').value='';
}
$('#dialogue .close').onclick=closeChat;
async function talkTo(id,task=null){
  const e=employee(id);if(!e||!world)return;
  if(drawer.open)drawer.close();
  if(config.open)config.close();
  if(speaker!==id){closeChat();$('#research').setAttribute('aria-pressed','false')}
  world.approach(e);
  hideNotice();speaker=id;chat.hidden=false;document.body.classList.add('talking');
  $('#dialogue strong').textContent=e.name;$('#dialogue .dept').textContent=e.dept;
  const report=task||tasks.find(t=>t.employeeId===id&&t.status==='報告あり');
  if(report&&(report.status==='報告あり'||report.synced&&report.status!=='完了')&&!pending.has(id)){
    await receive(e,report);
  }else{
    showChat();
    if(tasks.some(t=>t.employeeId===id&&t.status==='作業中'))notice(e.name+' が作業中です。');
  }
}
async function receive(e,t){
  pending.add(e.id);record(e.id,'user',t.content);showChat();
  try{
    if(settings.mode==='gas')t.reply=await runTask(settings,t);
    if(!t.reply?.answer)throw Error('回答が空でした。タスク一覧から再試行してください。');
    record(e.id,'model',t.reply.answer,t.reply);t.status='完了';
  }catch(error){
    record(e.id,'error',error.message+'\nタスク一覧から再試行できます。');
  }finally{
    pending.delete(e.id);refresh();
    if(speaker===e.id)showChat(true);
    else if(t.status==='完了')notice(e.name+' の報告を会話ログに保存しました。');
  }
}
$('#research').onclick=()=>{
  const b=$('#research');b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');
};
$('#direct').onsubmit=async event=>{
  event.preventDefault();stopSpeech();
  const id=speaker,message=$('#message').value.trim();if(!message||!id||pending.has(id))return;
  const history=logs.filter(h=>h.id===id&&h.role!=='error');
  const mode=$('#research').getAttribute('aria-pressed')==='true'?'research':'chat';
  pending.add(id);record(id,'user',message);$('#message').value='';$('#message').blur();refresh();showChat();
  try{
    const reply=await ask(settings,employee(id),message,mode,history);
    if(!reply.answer)throw Error('回答が空でした。もう一度お試しください。');
    record(id,'model',reply.answer,reply);
  }catch(error){record(id,'error',error.message)}
  finally{
    pending.delete(id);refresh();if(speaker===id)showChat(true);else notice(employee(id).name+' から返信がありました。');
  }
};
async function sendGlobal(text){
  const content=String(text||'').trim();if(!content||!world)return;
  if(content.length>4000){notice('指示は4000文字以内で入力してください。');return}
  if(syncing){notice('同期中です。完了後にもう一度お試しください。');return}
  const c=settings;
  assigning++;notice('担当社員を選んでいます…',null,0);
  try{
    const item=await assign(c,roster.employees,content);
    const t={id:'L'+(++sequence),content,...item,status:'作業中'};
    tasks.unshift(t);refresh();
    await perform(t,c);
  }catch(error){
    notice(error.message,null,10000);
    if(!$('#command').value)$('#command').value=content;
  }finally{assigning--}
}
async function perform(t,c){
  const e=employee(t.employeeId);
  t.status='作業中';refresh();notice(e.name+' が作業中です…',null,0);
  try{
    if(c.mode==='gas')await delay();
    else t.reply=await ask(c,e,c.mode==='gemini'&&t.prompt?t.prompt:t.content,'research');
    t.status='報告あり';refresh();
    notice(e.name+' から報告があります',t,0);
  }catch(error){
    t.status='エラー';t.error=error.message;refresh();
    record(e.id,'error',t.content+'\n'+error.message);
    if(!speaker&&!drawer.open&&!config.open)talkTo(e.id);
    else if(speaker===e.id)showChat();
    notice('調査に失敗しました。タスク一覧から再試行できます。',null,8500);
  }
}
$('#global').onsubmit=e=>{
  e.preventDefault();stopSpeech();
  const command=$('#command'),text=command.value;command.value='';command.blur();sendGlobal(text);
};
function drawItems(){
  const items=$('#items');items.replaceChildren();
  if(drawerType==='logs'){
    if(!logs.length)element(items,'p','まだ会話はありません。社員に近づくか、名前を選んで話しかけてください。');
    for(const h of [...logs].reverse()){
      const row=element(items,'article','');
      element(row,'b',h.role==='user'?roster.ceo.name+' → '+employee(h.id).name:employee(h.id).name);
      bubble(row,h);
    }
  }else{
    if(!tasks.length){
      element(items,'p','タスクはありません。全体指示を送ると、担当社員が決まります。');
      if(settings.mode==='demo')for(const sample of roster.tasks){
        const row=element(items,'article','');element(row,'small','デモの依頼例');element(row,'p',sample.content);
        element(row,'button','入力欄にセット').onclick=()=>{drawer.close();$('#command').value=sample.content;$('#command').focus()};
      }
    }
    for(const t of tasks){
      const row=element(items,'article','');
      element(row,'small',t.id+'　'+t.status);
      element(row,'b',employee(t.employeeId).name);element(row,'p',t.content);
      if(t.status==='報告あり'&&settings.mode==='gas')element(row,'small','報告を受け取るときにGASで調査を実行します。');
      if(t.reason)element(row,'small',t.reason);
      if(t.status==='報告あり'){
        const b=element(row,'button','すぐ聞く');b.disabled=pending.has(t.employeeId);b.onclick=()=>talkTo(t.employeeId,t);
      }
      if(t.status==='完了'&&t.reply){
        const detail=element(row,'details','');element(detail,'summary','報告を見る');
        bubble(detail,{...t.reply,text:t.reply.answer,role:'model'});
      }
      if(t.synced&&!['報告あり','完了','エラー'].includes(t.status)){
        const b=element(row,'button','調査を実行して報告を聞く');
        b.disabled=pending.has(t.employeeId);b.onclick=()=>talkTo(t.employeeId,t);
      }
      if(t.status==='エラー'){
        element(row,'small',t.error);
        element(row,'button','再試行').onclick=()=>{drawer.close();perform(t,settings)};
      }
    }
  }
}
function openDrawer(type){
  drawerType=type;stopSpeech();$('#drawer h2').textContent=type==='tasks'?'タスク一覧':'会話ログ';
  drawItems();drawer.showModal();drawer.scrollTop=0;
}
$('#tasks').onclick=()=>openDrawer('tasks');
$('#logs').onclick=()=>openDrawer('logs');
for(const dialog of [drawer,config]){
  dialog.querySelector('.close').onclick=()=>dialog.close();
  dialog.onclick=event=>{
    const r=dialog.getBoundingClientRect();
    if(event.target===dialog&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))dialog.close();
  };
}
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!drawer.open&&!config.open&&!e.isComposing){
    if(speaker)closeChat();else{document.activeElement.blur();hideNotice()}
  }
});
function updateFields(){
  $('#geminiFields').hidden=fields.mode.value!=='gemini';
  $('#gasFields').hidden=fields.mode.value!=='gas';$('#feedback').textContent='';
}
function openSettings(){
  stopSpeech();
  for(const key of Object.keys(defaults)){
    if(key==='search')fields.search.checked=settings.search;
    else fields[key].value=settings[key];
  }
  $('#active').textContent='現在のモード　'+modes[settings.mode];updateFields();
  config.showModal();config.scrollTop=0;
}
function readSettings(){
  const c={};
  for(const k of Object.keys(defaults))c[k]=k==='search'?fields.search.checked:fields[k].value.trim();
  validate(c);return c;
}
$('#settings').onclick=openSettings;
form.onchange=updateFields;
$('#test').onclick=async()=>{
  $('#test').disabled=true;$('#feedback').textContent='接続を確認中…';
  try{
    const c=readSettings();await testConnection(c);
    $('#feedback').textContent=c.mode==='demo'?'デモモードは接続不要です。':'接続に成功しました。';
  }catch(e){$('#feedback').textContent=e.message}
  finally{$('#test').disabled=false}
};
async function applySettings(c,save){
  if(syncing||assigning||pending.size||tasks.some(t=>!t.synced&&t.status==='作業中'))throw Error('処理が完了してから保存してください。');
  syncing=true;
  try{
    const incoming=c.mode==='gas'?await sync(c,roster.employees):null;
    const reset=c.mode!==settings.mode||(c.mode==='gas'&&(settings.url!==c.url||settings.token!==c.token))||
      (c.mode==='gemini'&&c.key!==settings.key);
    if(save)localStorage.setItem(storage,JSON.stringify(c));
    if(reset){closeChat();hideNotice();tasks=[];logs=[]}
    if(incoming)tasks=incoming.reverse().map(t=>{
      const current=tasks.find(old=>old.id===t.id&&old.employeeId===t.employeeId&&old.content===t.content);
      if(!reset&&current?.status==='報告あり'&&t.status==='未着手')return current;
      return t;
    });
    settings=c;refresh();
  }finally{syncing=false}
}
form.onsubmit=async event=>{
  event.preventDefault();$('#feedback').textContent='設定を確認中…';$('.actions .primary').disabled=true;
  try{
    const c=readSettings();await applySettings(c,true);config.close();
    notice(c.mode==='gas'?'社員名簿とタスクを同期しました。':'設定を保存しました。');
  }catch(e){$('#feedback').textContent=e.message}
  finally{$('.actions .primary').disabled=false}
};

const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
function stopSpeech(){
  if(recognition){recognition.abort();recognition=null}
  document.querySelectorAll('.mic').forEach(b=>b.classList.remove('record'));
}
for(const button of document.querySelectorAll('.mic')){
  if(!Speech){
    button.disabled=true;button.title='このブラウザは音声入力に対応していません。';
    button.setAttribute('aria-label',button.title);$('#speechInfo').textContent=button.title;
    continue;
  }
  button.onclick=()=>{
    const running=button.classList.contains('record');stopSpeech();if(running)return;
    const speech=recognition=new Speech(),input=button.form.querySelector('input'),before=input.value;
    speech.lang='ja-JP';speech.interimResults=true;
    speech.onresult=event=>{
      if(recognition===speech)input.value=(before+Array.from(event.results,r=>r[0].transcript).join('')).slice(0,4000);
    };
    speech.onend=()=>{button.classList.remove('record');if(recognition===speech)recognition=null};
    speech.onerror=event=>{if(event.error!=='aborted')notice('音声を認識できませんでした。マイクの許可をご確認ください。')};
    try{speech.start();button.classList.add('record')}catch{stopSpeech();notice('音声入力を開始できませんでした。')}
  };
}
async function boot(){
  const read=async file=>(await fetch('./'+file)).json();
  const [data,meta]=await Promise.all([read('data/employees.json'),read('assets/models/models_meta.json')]);
  roster=data;
  const ui={skipped:()=>skipped,talkTo,closeChat,speaker:()=>speaker,pending:id=>pending.has(id),blocked:()=>!!speaker||config.open||drawer.open};
  world=await createWorld(roster,meta,ui,api);
  refresh();
  try{
    const saved=JSON.parse(localStorage.getItem(storage));
    if(saved){
      const c={...defaults,...saved};validate(c);settings=c;refresh();await applySettings(c,false);
    }
  }catch(e){notice('設定の読み込み・同期に失敗しました。'+e.message,null,0)}
}
boot().catch(error=>{
  $('#progress').textContent='起動できません。WebGL 2とファイルの配信状況をご確認ください。';
  console.error(error);
});
