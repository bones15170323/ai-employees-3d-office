import {demo,keywordPick} from './demo.js';

const base='https://generativelanguage.googleapis.com/v1beta';
export const defaults={mode:'demo',key:'',chat:'gemini-4-hydrogen',research:'gemini-4-neon',search:true,url:'',token:''};
export const modes={demo:'デモモード',gemini:'Gemini API 直結',gas:'GAS 連携'};
export const delay=()=>new Promise(done=>setTimeout(done,1200+Math.random()*1300));

export function validate(c){
  if(!Object.hasOwn(modes,c.mode))throw Error('モードを選択してください。');
  if(c.mode==='gas'){
    if(!/^https:\/\/script\.google\.com\/(?:a\/[^/?#]+\/)?macros\/(?:a\/[^/?#]+\/)?s\/[\w-]+\/exec$/.test(c.url))throw Error('Google Apps Script の /exec で終わるWebアプリURLを確認してください。');
    if(!c.token)throw Error('合言葉を入力してください。');
  }
  if(c.mode==='gemini'){
    if(!c.key)throw Error('APIキーを入力してください。');
    if(![c.chat,c.research].every(m=>/^[\w.-]+$/.test(m)))throw Error('会話と調査のモデル名を確認してください。');
  }
}
async function request(url,options,secret){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),90000);
  try{
    const res=await fetch(url,{signal:ctl.signal,cache:'no-store',referrerPolicy:'no-referrer',...options});
    let json;
    try{json=await res.json()}catch{throw Error('応答を読み取れません。URLと公開設定をご確認ください。')}
    if(!res.ok||json.ok===false||json.error){
      const reason=String(json.error?.message||json.error||'接続先の設定をご確認ください。').replaceAll(secret,'***');
      throw Error((res.ok?'':'HTTP '+res.status+'　')+reason.slice(0,300));
    }
    return json;
  }catch(e){
    if(ctl.signal.aborted)throw Error('応答がタイムアウトしました。時間をおいて再度お試しください。');
    if(e instanceof TypeError)throw Error('通信できませんでした。ネットワークと接続設定をご確認ください。');
    throw e;
  }finally{clearTimeout(timer)}
}
export async function gas(c,action,params={}){
  validate(c);
  const response=await request(action?c.url:c.url+'?token='+encodeURIComponent(c.token),
    action?{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({token:c.token,action,...params})}:{},c.token);
  if(!response.ok)throw Error('GASから正しい応答がありません。');
  return response;
}
function parse(data,legacy){
  let answer='',queries=[];
  const sources=new Map();
  function cite(url,title){if(url&&!sources.has(url))sources.set(url,{url,title:title||url})}
  if(legacy){
    const cand=data.candidates?.[0],gm=cand?.groundingMetadata;
    answer=(cand?.content?.parts||[]).map(p=>p.text||'').join('');
    queries=gm?.webSearchQueries||[];
    for(const c of gm?.groundingChunks||[])if(c.web)cite(c.web.uri,c.web.title);
  }else{
    for(const step of data.steps||[]){
      if(step.type==='google_search_call')queries.push(...(step.arguments?.queries||[]));
      if(step.type==='model_output')for(const part of step.content||[]){
        if(part.type!=='text')continue;
        answer+=part.text||'';
        for(const a of part.annotations||[])if(a.type==='url_citation')cite(a.url,a.title);
      }
    }
    answer||=data.output_text||'';
  }
  if(!answer.trim())throw Error('回答が空でした。依頼内容とモデルをご確認ください。');
  return {answer:answer.trim(),queries,sources:[...sources.values()],searchUsed:!!(queries.length||sources.size)};
}
async function gemini(c,{model,input,system,thinking='low',max=3000,search=false}){
  validate(c);
  const attempt=async(legacy,web)=>{
    const url=base+(legacy?'/models/'+encodeURIComponent(model)+':generateContent':'/interactions');
    const payload=legacy?{
      systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:input}]}],generationConfig:{maxOutputTokens:max}
    }:{model,input,system_instruction:system,generation_config:{thinking_level:thinking,max_output_tokens:max},store:false};
    if(web)payload.tools=legacy?[{google_search:{}}]:[{type:'google_search'}];
    const data=await request(url,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','x-goog-api-key':c.key},body:JSON.stringify(payload)},c.key);
    return {...parse(data,legacy),model,note:search&&!web?'検索なしで回答しました。':''};
  };
  try{return await attempt(false,search)}
  catch{
    if(search)try{return await attempt(false,false)}catch{}
    try{return await attempt(true,search)}
    catch(e){throw Error('Gemini API の呼び出しに失敗しました。キーとモデル名をご確認ください。\n'+e.message)}
  }
}
export async function testConnection(c){
  validate(c);
  if(c.mode==='gas')await gas(c,'ping');
  if(c.mode==='gemini')await gemini(c,{model:c.chat,input:'接続テスト',system:'OKとだけ答えてください。',max:256});
}
export async function sync(c,employees){
  const data=await gas(c);
  if(!Array.isArray(data.tasks)||!Array.isArray(data.employees)||data.employees.length!==employees.length||
     employees.some(e=>!data.employees.find(a=>e.id===a.id&&e.name===a.name))){
    throw Error('シートの社員ID・名前とローカル名簿が一致しません。');
  }
  return data.tasks.map(t=>{
    const employeeId=employees.find(e=>e.name===t.employee||e.id===t.employee)?.id;
    if(!employeeId)throw Error('タスク '+t.id+' の担当を名簿で確認できません。');
    return {...t,employeeId,status:t.status||'未着手',synced:true,reply:t.result?{answer:String(t.result)}:null};
  });
}
export async function assign(c,employees,content){
  if(c.mode==='gas'){
    const data=await gas(c,'assign',{tasks:[content]});
    const t=data.assigned?.[0];
    if(!t?.id||!employees.some(e=>e.id===t.employeeId&&e.name===t.employee))throw Error('GASの担当社員を照合できませんでした。');
    return t;
  }
  if(c.mode==='gemini'){
    const catalog=employees.map(e=>e.id+'｜'+e.name+'｜'+e.role+'｜得意:'+e.skills+'｜KW:'+e.keywords.join(',')).join('\n');
    const system='あなたは社員への仕事の振り分け担当です。社員一覧とタスク一覧を見て、各タスクに最も向く社員を1人選びます。出力はJSON配列のみ（説明文・コードフェンス禁止）。';
    const input='【社員一覧】\n'+catalog+'\n\n【タスク一覧】\n0: '+content+
      '\n\n出力形式: [{"index":0,"employee_id":"E01","reason":"20字程度の理由","prompt":"@Gemini Notebook その社員のノートの情報だけを根拠に、〜してください。足りない情報は推測せず質問してください。"}]';
    try{
      const {answer}=await gemini(c,{model:c.chat,system,input,max:4000});
      const parsed=JSON.parse(answer.slice(answer.indexOf('['),answer.lastIndexOf(']')+1)).find(x=>Number(x.index)===0);
      if(parsed&&employees.some(e=>e.id===parsed.employee_id)){
        return {employeeId:parsed.employee_id,reason:parsed.reason,prompt:parsed.prompt};
      }
    }catch{/* The local roster remains available when model routing fails. */}
  }
  return keywordPick(content,employees);
}
export async function ask(c,e,message,mode,previous=[]){
  const history=previous.slice(-6).map(h=>({role:h.role,text:h.text.slice(0,800)}));
  if(c.mode==='demo'){await delay();return demo(e,message,history)}
  if(c.mode==='gas')return gas(c,'chat',{employee:e.id,message,mode,history});
  const system=e.systemInstruction+'\n\n【口調】'+e.tone+'\n【あなたの役割】'+e.role+
    '\n\n【参照元資料】（社内資料。ここにあることは根拠として使い、ないことは推測で断定しない）\n'+(e.referenceText||'（なし）')+
    '\n\n【回答のきまり】日本語。先に結論、次に補足。長くなりすぎず、最後に「次にやること」を1つ。Web検索を使った場合は出典の見出しを付ける。';
  const hist=history.map(h=>(h.role==='model'?'社員':'社長')+': '+h.text).join('\n');
  const input=(hist?'【ここまでの会話】\n'+hist+'\n\n':'')+'【社長の指示】\n'+message;
  const research=mode==='research';
  return gemini(c,{system,input,model:c[mode],thinking:research?'medium':'low',search:c.search,max:research?8000:3000});
}
export async function runTask(c,t){
  const result=await gas(c,'run_task',{taskId:t.id});
  return {...result,answer:result.result};
}
