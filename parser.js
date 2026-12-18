const tm=require('vscode-textmate'), onig=require('vscode-oniguruma')
const fs=require('fs'),path=require('path')
const han=/[\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/u
function createParser(extensions){
 const scopes=new Map(),langs=new Map(), cache=new WeakMap()
 for(const ext of extensions) for(const g of ext.packageJSON.contributes?.grammars||[]){
  if(!g.path||!g.scopeName||!ext.extensionPath)continue
  scopes.set(g.scopeName,path.resolve(ext.extensionPath,g.path))
  if(g.language)langs.set(g.language,g.scopeName)
 }
 const registry=new tm.Registry({
  onigLib:onig.loadWASM(fs.readFileSync(require.resolve('vscode-oniguruma/release/onig.wasm'))).then(()=>onig),
  loadGrammar:async scope=>{
   const p=scopes.get(scope)
   return p?tm.parseRawGrammar(await fs.promises.readFile(p,'utf8'),p):null
  }
 })
 async function context(doc,pos){
  const scope=langs.get(doc.languageId)
  if(!scope)return null
  const grammar=await registry.loadGrammar(scope)
  if(!grammar||doc.isClosed||pos.line>=doc.lineCount)return null
  let rows=cache.get(doc)
  if(!rows)cache.set(doc,rows=[])
  const n=pos.line,x=pos.character
  for(let i=rows.length;i<=n;i++){
   const line=doc.lineAt(i).text
   if(line.length>20000)return null
   const row=grammar.tokenizeLine(line,rows[i-1]?.ruleStack||tm.INITIAL,40)
   if(row.stoppedEarly)return null
   rows.push(row)
  }
  const line=doc.lineAt(n).text, tokens=rows[n].tokens
  const kind=t=>t?.scopes.slice().reverse().find(s=>/^(comment|string)(\.|$)/.test(s))
  const left=tokens.find(t=>t.startIndex<x&&t.endIndex>=x)
  const right=tokens.find(t=>t.startIndex<=x&&t.endIndex>x)
  const l=kind(left),r=kind(right)
  const code={key:'code',zh:false}
  if(r?.startsWith('comment')||(l?.startsWith('comment')&&x===line.length&&!line.endsWith('*/'))){
   const t=r?.startsWith('comment')?right:left
   return {key:'comment:'+n+':'+tokens.find(a=>kind(a)===kind(t)).startIndex,zh:true}
  }
  const curly=/“[^”]*”|‘[^’]*’/gu
  for(const m of line.matchAll(curly))if(m.index<x&&x<m.index+m[0].length)return {key:'quote:'+n+':'+m.index,zh:true}
  if(!r?.startsWith('string')||(!l&&x!==0))return code
  let a=tokens.indexOf(right),b=a
  const boundary=(i,s)=>tokens[i].scopes.some(k=>k.includes('definition.string.'+s))
  if(boundary(a,'begin')&&tokens[a].startIndex===x)return code
  while(a>0&&kind(tokens[a-1])===r&&!boundary(a,'begin')&&!boundary(a-1,'end'))a--
  while(b+1<tokens.length&&kind(tokens[b+1])===r&&!boundary(b,'end')&&!boundary(b+1,'begin'))b++
  const start=tokens[a].startIndex, raw=line.slice(start,tokens[b].endIndex)
  const body=raw.replace(/^[rubf]*(?:"""|'''|["'`])/i,'').replace(/(?:"""|'''|["'`])$/,'')
  return {key:'string:'+n+':'+start,stringStart:start,zh:!body||han.test(body)}
 }
 return {context,invalidate(doc,line){const rows=cache.get(doc);if(rows)rows.length=Math.min(rows.length,line)}}
}
module.exports=createParser
