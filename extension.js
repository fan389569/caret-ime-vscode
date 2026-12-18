const v=require('vscode'),path=require('path')
const supported=new Set('python java kotlin groovy yaml properties sql javascript javascriptreact typescript typescriptreact c cpp'.split(' '))
exports.activate=ctx=>{
 if(process.platform!=='win32')return
 const win=v.window,parser=require('./parser')(v.extensions.all)
 const badge=win.createStatusBarItem(v.StatusBarAlignment.Right,12)
 badge.command='caretIme.toggle'
 const show=s=>{badge.text='Caret '+s;badge.tooltip='Caret IME · 点击暂停或恢复';badge.show()}
 let enabled=true,seq=0,timer,last,child
 // Keep the original input decision while a string contains uncommitted pinyin.
 // A mode change by the user is respected even before verification finishes.
 let composingString=null
 const pending=[]
 function request(cmd){
  if(!child){
   const p=child=require('child_process').spawn(path.join(__dirname,'bridge.exe'),[String(process.ppid)],{windowsHide:true})
   const close=()=>{if(child===p){child=null;while(pending.length)pending.shift()('error')}}
   p.on('error',close);p.on('close',close);p.stdin.on('error',close)
   require('readline').createInterface({input:p.stdout}).on('line',s=>{if(child===p)pending.shift()?.(s)})
  }
  return new Promise(resolve=>{pending.push(resolve);child.stdin.write(cmd+'\n')})
 }
 function eligible(e){
  return enabled&&e&&win.state.focused&&e===win.activeTextEditor&&e.selections.length===1&&e.selection.isEmpty&&supported.has(e.document.languageId)
 }
 function schedule(){
  clearTimeout(timer)
  const id=++seq,e=win.activeTextEditor
  if(!enabled)return show('暂停')
  if(!eligible(e)){
   if(!e || !win.state.focused || e.selections.length!==1)composingString=null
   badge.hide();return
  }
  // Document changes can arrive before the updated selection.
  const pos=e.selection.active
  if(pos.line>=e.document.lineCount){composingString=null;badge.hide();return}
  const text=e.document.lineAt(pos.line).text
  const x=pos.character
  if(composingString){
   const {editor,line,start,quote}=composingString
   if(e!==editor || pos.line!==line || x<=start || text[start]!==quote ||
      (x>start+1 && text[x-1]===quote)) composingString=null
  }
  // Capture empty quotes before the debounce, even when typing starts immediately.
  if(x>0 && text[x-1]===text[x] && ['"', "'", '`'].includes(text[x]) &&
     composingString?.start!==x-1){
   composingString={editor:e,line:pos.line,start:x-1,quote:text[x],started:false}
  }
  const valid=()=>id===seq&&eligible(e)
  async function apply(){
   const c=await parser.context(e.document,e.selection.active)
   if(!valid())return
   if(!c){badge.hide();return}
   const start=c.stringStart
   const inString=start!==undefined
   if(!inString || composingString?.start!==start) composingString=null
   if(inString && c.zh && !composingString)
    composingString={editor:e,line:pos.line,start,quote:text[start],started:false}
   const state=await request('read')
   if(!valid())return
   if(state==='busy'){timer=setTimeout(run,100);return}
   const [hwnd,lang,mode]=state.split(' ')
   if(lang!=='2052'||!['0','1'].includes(mode)){last=null;return show('–')}
   if(composingString?.started){
    // Do not send either mode while the same string is being edited.
    return show(+mode?'中':'手动')
   }
   const target=Number(c.zh || !!composingString)
   if(composingString)composingString.started=true
   if(last?.editor===e&&last.key===c.key&&last.hwnd===hwnd&&last.target===target){
    if(last.override||(+mode!==last.mode&&Date.now()-last.time>350)){
     last.override=true;return show('手动')
    }
    if(+mode===target&&Date.now()-last.time<200)return
   }
   if(+mode!==target){
    const result=await request('set '+target+' '+state)
    if(!valid())return
    if(result!=='sent'){if(composingString)composingString.started=false;last=null;return show('–')}
    await new Promise(r=>setTimeout(r,90))
    if(!valid())return
    const check=await request('read')
    if(!valid())return
    if(check.split(' ')[2]!==String(target)){last=null;return show('未确认')}
   }
   last={editor:e,key:c.key,hwnd,target,mode:target,time:Date.now()}
   show(target?'中':'EN')
  }
  function run(){apply().catch(err=>{console.error('Caret IME',err);if(valid())show('异常')})}
  timer=setTimeout(run,85)
 }
 const reset=()=>{composingString=null;last=null;schedule()}
 ctx.subscriptions.push(badge,win.onDidChangeActiveTextEditor(reset),win.onDidChangeWindowState(reset),
 win.onDidChangeTextEditorSelection(ev=>{if(ev.textEditor===win.activeTextEditor)schedule()}),
 v.workspace.onDidChangeTextDocument(ev=>{
  if(!ev.contentChanges.length)return
  parser.invalidate(ev.document,ev.contentChanges.reduce((n,c)=>Math.min(n,c.range.start.line),Infinity))
  if(ev.document===win.activeTextEditor?.document)schedule()
 }),v.commands.registerCommand('caretIme.toggle',()=>{enabled=!enabled;reset()}),
 {dispose(){seq++;clearTimeout(timer);child?.kill()}})
 schedule()
}
