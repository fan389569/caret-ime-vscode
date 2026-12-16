using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
class Bridge {
 static int owner;
 [StructLayout(LayoutKind.Sequential)] struct Info {
  public int size,flags;
  public IntPtr active,focus,capture,menu,move,caret;
  public int x,y,r,b;
 }
 [DllImport("user32")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr w,out int pid);
 [DllImport("user32")] static extern bool GetGUIThreadInfo(uint tid,ref Info info);
 [DllImport("user32")] static extern IntPtr GetKeyboardLayout(uint tid);
 [DllImport("imm32")] static extern IntPtr ImmGetDefaultIMEWnd(IntPtr w);
 [DllImport("user32")] static extern IntPtr SendMessageTimeout(IntPtr w,int msg,int action,int value,int flags,int timeout,out IntPtr result);
 [DllImport("user32")] static extern short GetAsyncKeyState(int key);

 static int Read(IntPtr ime,int action){
  IntPtr result;
  return ime!=IntPtr.Zero && SendMessageTimeout(ime,0x283,action,0,2,60,out result)!=IntPtr.Zero ? result.ToInt32() : -1;
 }
 static bool Busy(){
  foreach(int k in new int[]{1,2,4,16,17,18,91,92}) if(GetAsyncKeyState(k)<0) return true;
  return false;
 }
 static string Run(string cmd){
  IntPtr w=GetForegroundWindow();
  int pid;
  uint tid=GetWindowThreadProcessId(w,out pid);
  if(w==IntPtr.Zero || pid!=owner) return "away";
  Info info=new Info(); info.size=Marshal.SizeOf(info);
  if(!GetGUIThreadInfo(tid,ref info)||info.focus==IntPtr.Zero||Busy()) return "busy";
  IntPtr ime=ImmGetDefaultIMEWnd(info.focus);
  int lang=(int)(GetKeyboardLayout(tid).ToInt64()&65535);
  int open=Read(ime,5), conv=Read(ime,1);
  string state=w+" "+lang+" "+open+" "+conv;
  if(cmd=="read")return state;
  if(open>=0 && open<=1 && cmd=="set "+(1-open)+" "+state && lang==2052 && GetForegroundWindow()==w && !Busy()){
   IntPtr res; return SendMessageTimeout(ime,0x283,6,1-open,2,80,out res)!=IntPtr.Zero ? "sent" : "error";
  }
  return "skipped";
 }
 static void Main(string[] args){
  if(args.Length!=1||!int.TryParse(args[0],out owner)||owner<=0)return;
  string cmd;
  while((cmd=Console.ReadLine())!=null){
   try{ Console.WriteLine(Run(cmd)); }catch{ Console.WriteLine("error"); }
  }
 }
}
