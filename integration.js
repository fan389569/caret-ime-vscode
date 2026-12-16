const v=require('vscode'),fs=require('fs'),path=require('path')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
exports.run=async()=>{
 const log=s=>fs.appendFileSync(path.join(__dirname,'results.log'),s+'\n')
 const proc=require('child_process').spawn(path.join(__dirname,'bridge.exe'),[String(process.ppid)],{windowsHide:true})
 const lines=require('readline').createInterface({input:proc.stdout})
 const read=()=>new Promise(r=>{lines.once('line',r);proc.stdin.write('read\n')})
 try{
 const api=await v.extensions.getExtension('fan389569.caret-ime').activate()
 for(const language of ['java','python']){
 const comment=language==='java'?'// ':'# '
 const content=['x = "你好"','x = "userId"','x = ""','x = “你好”',comment+'abc','x = 12','x = "abc中文def"'].join('\n')
 const d=await v.workspace.openTextDocument({language,content})
 const e=await v.window.showTextDocument(d)
 const original=e.options.cursorStyle
 await sleep(600)
 for(const [i,x,want,end] of [[0,6,1],[0,8,0],[1,6,0],[2,5,1],[3,6,1],[5,2,0],[4,4,1],[4,6,1],[5,3,1,0],[5,3,0],[6,6,1],[5,2,0]]){
 e.selections=[new v.Selection(end??i,end===undefined?x:0,i,x)]
 await sleep(420)
 const s=await read()
 const paint=api.currentColor()
 const ok=want&&end===undefined?paint?.shade==="#008000"&&paint.at.isEqual(e.selection.active):!paint&&e.options.cursorStyle===original
 log([language,i,x,end===undefined?'caret':'selection',s,want,ok&&+s.split(' ')[2]===want?'PASS':'FAIL'].join(' '))
 }
 for(const selections of [[new v.Selection(5,3,0,6)],[new v.Selection(0,6,0,6),new v.Selection(4,3,4,3)]]){
 e.selections=selections
 await sleep(400)
 const s=await read()
 log(language+' '+(selections.length===2?'multi':'reverse')+' '+s+(!api.currentColor()&&s.split(' ')[2]==='0'?' PASS':' FAIL'))
 }
 e.selection=new v.Selection(0,6,0,6)
 await sleep(420)
 await v.commands.executeCommand('caretIme.toggle')
 await sleep(230)
 log(language+' pause '+(!api.currentColor()&&e.options.cursorStyle===original?'PASS':'FAIL'))
 await v.commands.executeCommand('caretIme.toggle')
 await sleep(420)
 log(language+' resume '+(api.currentColor()?.shade==='#008000'?'PASS':'FAIL'))
 await v.commands.executeCommand('workbench.action.revertAndCloseActiveEditor')
 }
 }catch(e){log(e.stack);throw e}finally{proc.kill()}
}
