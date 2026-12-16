const v=require('vscode'),fs=require('fs'),path=require('path'),json=require('jsonc-parser')
const color=s=>typeof s==='string'&&/^#(?:[a-f0-9]{3}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(s)?s:undefined
function comments(rules){
 let result
 if(Array.isArray(rules))for(const rule of rules){
  const scopes=String(rule.scope).split(',').map(x=>x.trim())
  if(scopes.some(x=>['comment','comment.line','comment.block'].includes(x)))result=color(rule.settings?.foreground)||result
 }
 return result
}
function themeFile(root,file,depth=0){
 if(depth>8||!file.startsWith(root+path.sep))return
 const t=json.parse(fs.readFileSync(file,'utf8'))
 return comments(t.tokenColors)||(t.include&&themeFile(root,path.resolve(path.dirname(file),t.include),depth+1))
}
function commentColor(){
 const config=v.workspace.getConfiguration()
 const name=config.get('workbench.colorTheme')
 const custom=config.get('editor.tokenColorCustomizations')||{}
 for(const block of [custom['['+name+']'],custom]){
  const c=comments(block?.textMateRules)||color(block?.comments)
  if(c)return c
 }
 for(const ext of v.extensions.all){
  const t=ext.packageJSON.contributes?.themes?.find(t=>t.id===name||t.label===name)
  if(t?.path)try{
   const root=path.resolve(ext.extensionPath)
   const c=themeFile(root,path.resolve(root,t.path))
   if(c)return c
  }catch{}
 }
 return [1,4].includes(v.window.activeColorTheme.kind)?'#008000':'#6A9955'
}
module.exports=function(){
 let editor,decoration,shade,at,original
 function clear(){
  if(editor)try{
   editor.setDecorations(decoration,[])
   if(original!=null&&editor.options.cursorStyle===v.TextEditorCursorStyle.LineThin)
    editor.options={cursorStyle:original}
  }catch{}
  original=undefined
  editor=at=undefined
 }
 function paint(e,zh){
  if(!zh||!e||e.selections.length!==1||!e.selection.isEmpty)return clear()
  try{
   if(!decoration){
    shade=commentColor()
    decoration=v.window.createTextEditorDecorationType({
     rangeBehavior:v.DecorationRangeBehavior.ClosedClosed,
     before:{contentText:'\u200b',width:'0px',height:'1.15em',border:'3px solid '+shade,borderWidth:'0 0 0 3px',margin:'0 -3px 0 0',verticalAlign:'text-bottom'}
    })
   }
   if(editor!==e){
    clear()
    if(e.options.cursorStyle===v.TextEditorCursorStyle.Line){
     original=e.options.cursorStyle
     e.options={cursorStyle:v.TextEditorCursorStyle.LineThin}
    }
   }
   editor=e
   at=e.selection.active
   e.setDecorations(decoration,[new v.Range(at,at)])
  }catch(err){clear();console.warn('Caret IME color',err)}
 }
 function dispose(){clear();decoration?.dispose();decoration=undefined}
 return {paint,clear,dispose,current:()=>editor?{shade,at}:null}
}
