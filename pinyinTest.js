const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {EventEmitter} = require('node:events')
const {PassThrough} = require('node:stream')
const {mock} = require('node:test')
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

// Real TextMate grammars and extension scheduler, simulated editor events and IME.
async function run() {
 const root = process.argv[2]
 if (!root) throw Error('Pass the path to VS Code resources/app/extensions')
 const all = ['java','python'].map(name => {
  const extensionPath = path.resolve(root,name)
  return {extensionPath,packageJSON:JSON.parse(fs.readFileSync(path.join(extensionPath,'package.json'),'utf8'))}
 })
 const events = {}
 const on = name => fn => { events[name] = fn }
 const doc = {lineCount:1,lineAt:()=>({text:line})}
 const editor = {document:doc}
 let line, mode=0
 const writes=[]
 const v = {
  extensions:{all}, StatusBarAlignment:{Right:1},
  window:{state:{focused:true},activeTextEditor:editor,
   createStatusBarItem:()=>({hide(){},show(){}}),
   onDidChangeActiveColorTheme:on('theme'),onDidChangeWindowState:on('focus'),
   onDidChangeActiveTextEditor:on('editor'),onDidChangeTextEditorSelection:on('move')},
  workspace:{onDidChangeConfiguration:on('config'),onDidChangeTextDocument:on('change')},
  commands:{registerCommand:()=>{}}
 }
 const child = Object.assign(new EventEmitter(),{stdout:new PassThrough(),stdin:new PassThrough(),kill(){this.stdout.end()}})
 child.stdin.on('data',b=>{
  const cmd=b.toString().trim()
  if(cmd==='read') child.stdout.write('42 2052 '+mode+' 1\n')
  else {mode=Number(cmd.split(' ')[1]);writes.push(mode);child.stdout.write('sent\n')}
 })
 mock.method(require('child_process'),'spawn',()=>child)
 const Module=require('node:module'),load=Module._load
 mock.method(Module,'_load',function(id,...rest){
  if(id==='vscode')return v
  return load.call(this,id,...rest)
 })
 function move(character){
  editor.selection={active:{line:0,character},isEmpty:true}
  editor.selections=[editor.selection]
  events.move?.({textEditor:editor})
 }
 function type(body){
  line='x = "'+body+'"'
  events.change?.({document:doc,contentChanges:[{range:{start:{line:0}}}]})
  move(5+body.length)
 }
 type('')
 doc.languageId='java'
 const ctx={subscriptions:[]}
 require('./extension').activate(ctx)
 try {
  for(const lang of ['java','python']){
   doc.languageId=lang
   events.editor()
   type('')
   await wait(500)
   assert.equal(mode,1,lang+' empty quotes')
   writes.length=0
   for(const body of ['n','ni','nih','nihao','ni','你好']){
    type(body)
    await wait(240)
    assert.deepEqual(writes,[],lang+' changed IME during '+body)
   }
   move(line.length)
   await wait(260)
   assert.equal(mode,0,'outside quotes')
   type('userId')
   await wait(230)
   assert.equal(mode,0,'existing ASCII string')
   type('')
   await wait(115)
   type('pin')
   await wait(520)
   assert.equal(mode,1,'pinyin during switch verification')
   mode=0
   type('piny')
   await wait(260)
   assert.equal(mode,0,'manual English')
   move(1)
   await wait(240)
   type('')
   await wait(260)
   type('abc')
   await wait(240)
   move(1)
   await wait(240)
   mode=1
   move(6)
   await wait(240)
   assert.equal(mode,0,'re-enter ASCII string')
   move(1)
   await wait(230)
   mode=1
   writes.length=0
   type('')
   type('n')
   await wait(320)
   assert.deepEqual(writes,[],'first key before debounce')
   type('nihao')
   await wait(1100)
   assert.deepEqual(writes,[],'pause to choose a candidate')
   type('你好')
   await wait(240)
   assert.deepEqual(writes,[],'candidate committed')
   move(line.length)
   await wait(230)
   assert.equal(mode,0,'back to code after commitment')
   console.log(lang+' PASS')
  }
 } finally {ctx.subscriptions.at(-1).dispose();mock.restoreAll()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
