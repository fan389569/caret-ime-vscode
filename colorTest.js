const v=require('vscode'),fs=require('fs'),path=require('path'),assert=require('assert')
const wait=()=>new Promise(r=>setTimeout(r,110))
exports.run=async()=>{
 const log=s=>fs.appendFileSync(path.join(__dirname,'color.log'),s+'\n')
 const api=await v.extensions.getExtension('fan389569.caret-ime').activate()
 await v.commands.executeCommand('caretIme.toggle')
 const c=require('./color')(),p=require('./parser')(v.extensions.all)
 try{
 for(const language of ['java','python']){
 const comment=language==='java'?'// ':'# '
 const content=['x = "你好"','x = "userId"','x = ""','x = “你好”',comment+'abc','x = 12','x = "abc中文def"'].join('\n')
 const d=await v.workspace.openTextDocument({language,content})
 const e=await v.window.showTextDocument(d)
 const original=e.options.cursorStyle
 for(const [i,x,want,end] of [[0,6,1],[0,8,0],[1,6,0],[2,5,1],[3,6,1],[5,2,0],[4,4,1],[4,6,1],[5,3,0,0],[5,3,0],[6,6,1],[5,2,0],[0,6,0,5]]){
 e.selections=[new v.Selection(end??i,end===undefined?x:0,i,x)]
 await wait()
 c.paint(e,(await p.context(d,e.selection.active)).zh)
 await wait()
 const paint=c.current()
 assert(want?paint?.shade==='#008000'&&paint.at.isEqual(e.selection.active):!paint&&e.options.cursorStyle===original)
 log(language+' '+i+' '+x+' PASS')
 }
 e.selections=[new v.Selection(0,6,0,6),new v.Selection(4,3,4,3)]
 await wait()
 c.paint(e,true)
 assert(!c.current())
 log(language+' multi PASS')
 await v.commands.executeCommand('workbench.action.revertAndCloseActiveEditor')
 }
 }catch(err){log(err.stack);throw err}finally{c.dispose()}
}
