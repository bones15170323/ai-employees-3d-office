// Escape before formatting. All element names come from this module.
function inline(value){
  const escaped=value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  return escaped.replace(/`([^`]+)`|\*\*(.+?)\*\*/g,(_,code,bold)=>
    code!==undefined?'<code>'+code+'</code>':'<strong>'+bold+'</strong>')
}
export function markdown(text){
  let html='',paragraph=false
  // Keep the last li open at each depth so child lists belong to it.
  const lists=[]
  function closeList(){
    html+='</li></'+lists.pop().tag+'>'
  }
  function closeParagraph(){
    if(paragraph)html+='</p>'
    paragraph=false
  }
  for(const raw of text.split(/\r?\n/)){
    const line=raw.trim()
    if(!line){
      closeParagraph()
      continue
    }
    const item=line.match(/^([-*]|(\d+)\.)\s+(.+)/)
    if(item){
      closeParagraph()
      const indent=raw.length-raw.trimStart().length
      const number=Number(item[2])
      const tag=item[2]?'ol':'ul'
      while(lists.length&&lists.at(-1).indent>indent)closeList()
      if(lists.at(-1)?.indent===indent&&lists.at(-1).tag!==tag)closeList()
      if(lists.at(-1)?.indent!==indent){
        const start=tag==='ol'&&number!==1?' start="'+number+'"':''
        html+='<'+tag+start+'>'
        lists.push({indent,tag,next:number})
      }else html+='</li>'
      const list=lists.at(-1)
      const value=tag==='ol'&&number!==list.next?' value="'+number+'"':''
      html+='<li'+value+'>'+inline(item[3])
      list.next=number+1
      continue
    }
    while(lists.length)closeList()
    const heading=line.match(/^(#{1,3})\s+(.+)/)
    if(heading||/^-{3,}$/.test(line)){
      closeParagraph()
      if(heading){
        const tag='h'+heading[1].length
        html+='<'+tag+'>'+inline(heading[2])+'</'+tag+'>'
      }else html+='<hr>'
    }else{
      html+=(paragraph?'<br>':'<p>')+inline(line)
      paragraph=true
    }
  }
  closeParagraph()
  while(lists.length)closeList()
  return html
}
