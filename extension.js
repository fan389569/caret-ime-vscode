const v=require('vscode'),path=require('path')
const supported=new Set('python java kotlin groovy yaml properties sql javascript javascriptreact typescript typescriptreact c cpp'.split(' '))
exports.activate=ctx=>{
 if(process.platform!=='win32')return
 const win=v.window,parser=require('./parser')(v.extensions.all)
 const cursor=require('./color')()
 const badge=win.createStatusBarItem(v.StatusBarAlignment.Right,12)
 badge.command='caretIme.toggle'
 const show=s=>{if(s!=='中'&&s!=='手动')cursor.clear();badge.text='Caret '+s;badge.tooltip='Caret IME · 点击暂停或恢复';badge.show()}
 let enabled=true,seq=0,timer,last,child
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
  if(!eligible(e)){cursor.clear();badge.hide();return}
  const valid=()=>id===seq&&eligible(e)
  async function apply(){
   const c=await parser.context(e.document,e.selection.active)
   if(!valid())return
   if(!c){cursor.clear();return}
   const state=await request('read')
   if(!valid())return
   if(state==='busy'){timer=setTimeout(run,100);return}
   const [hwnd,lang,mode]=state.split(' ')
   if(lang!=='2052'||!['0','1'].includes(mode)){last=null;return show('–')}
   const target=Number(c.zh)
   if(last?.editor===e&&last.key===c.key&&last.hwnd===hwnd&&last.target===target){
    if(last.override||(+mode!==last.mode&&Date.now()-last.time>350)){
     last.override=true;cursor.paint(e,+mode);return show('手动')
    }
    if(+mode===target&&Date.now()-last.time<200){cursor.paint(e,target);return}
   }
   if(+mode!==target){
    const result=await request('set '+target+' '+state)
    if(!valid())return
    if(result!=='sent'){last=null;return show('–')}
    await new Promise(r=>setTimeout(r,90))
    if(!valid())return
    const check=await request('read')
    if(!valid())return
    if(check.split(' ')[2]!==String(target)){last=null;return show('未确认')}
   }
   last={editor:e,key:c.key,hwnd,target,mode:target,time:Date.now()}
   cursor.paint(e,target)
   show(target?'中':'EN')
  }
  function run(){apply().catch(err=>{console.error('Caret IME',err);if(valid())show('异常')})}
  timer=setTimeout(run,85)
 }
 const reset=()=>{cursor.clear();last=null;schedule()}
 const refresh=()=>{cursor.dispose();schedule()}
 ctx.subscriptions.push(badge,cursor,win.onDidChangeActiveColorTheme(refresh),
 v.workspace.onDidChangeConfiguration(ev=>{if(ev.affectsConfiguration("editor.tokenColorCustomizations")||ev.affectsConfiguration("workbench.colorTheme"))refresh()}),win.onDidChangeActiveTextEditor(reset),win.onDidChangeWindowState(reset),
 win.onDidChangeTextEditorSelection(ev=>{if(ev.textEditor===win.activeTextEditor)schedule()}),
 v.workspace.onDidChangeTextDocument(ev=>{
  if(!ev.contentChanges.length)return
  parser.invalidate(ev.document,ev.contentChanges.reduce((n,c)=>Math.min(n,c.range.start.line),Infinity))
  if(ev.document===win.activeTextEditor?.document)schedule()
 }),v.commands.registerCommand('caretIme.toggle',()=>{enabled=!enabled;reset()}),
 {dispose(){seq++;clearTimeout(timer);child?.kill()}})
 schedule()
 return {currentColor:cursor.current}
}
