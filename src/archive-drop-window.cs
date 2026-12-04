using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;

[StructLayout(LayoutKind.Sequential)]
public struct DropPoint { public int X, Y; }

[ComImport, Guid("00000122-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface INativeDropTarget {
 [PreserveSig] int DragEnter(IDataObjectNative data, uint keys, DropPoint point, ref uint effect);
 [PreserveSig] int DragOver(uint keys, DropPoint point, ref uint effect);
 [PreserveSig] int DragLeave();
 [PreserveSig] int Drop(IDataObjectNative data, uint keys, DropPoint point, ref uint effect);
}
[ComImport, Guid("0000010E-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IDataObjectNative {}
[ComImport, Guid("000214E6-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IShellDropFolder {
 void ParseDisplayName();
 void EnumObjects();
 void BindToObject();
 void BindToStorage();
 void CompareIDs();
 [PreserveSig] int CreateViewObject(IntPtr window, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out INativeDropTarget target);
}

[ComVisible(true), ClassInterface(ClassInterfaceType.None)]
public sealed class ArchiveDropWindow : Form, INativeDropTarget {
 [DllImport("shell32.dll", CharSet=CharSet.Unicode)]
 static extern int SHParseDisplayName(string folder,IntPtr context,out IntPtr pidl,uint attributes,out uint result);
 [DllImport("shell32.dll")]
 static extern int SHBindToObject(IntPtr folder,IntPtr pidl,IntPtr context,ref Guid iid,[MarshalAs(UnmanagedType.Interface)] out IShellDropFolder result);
 [DllImport("ole32.dll")] static extern int RegisterDragDrop(IntPtr window, INativeDropTarget target);
 [DllImport("ole32.dll")] static extern int RevokeDragDrop(IntPtr window);
 [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window,int command);
 INativeDropTarget target;
 string folder;
 bool automatic;
 Timer releaseTimer;
 [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window,out uint process);
 protected override bool ShowWithoutActivation { get { return automatic; } }
 static bool IsWinRARDragging(){
  if((GetAsyncKeyState(1)&0x8000)==0)return false;
  uint pid;GetWindowThreadProcessId(GetForegroundWindow(),out pid);
  try { using(var process=System.Diagnostics.Process.GetProcessById((int)pid)) return string.Equals(process.ProcessName,"WinRAR",StringComparison.OrdinalIgnoreCase); }
  catch { return false; }
 }
 public static void RunAutomatic(){
  Application.OleRequired();
  using(var window=new ArchiveDropWindow(null)){
   window.automatic=true;
   window.FormBorderStyle=FormBorderStyle.None;
   window.ShowInTaskbar=false;
   window.StartPosition=FormStartPosition.Manual;
   window.Opacity=0.02;
   window.TopMost=true;
   var handle=window.Handle;
   Marshal.ThrowExceptionForHR(RegisterDragDrop(handle,window));
   window.releaseTimer=new Timer{Interval=60};
   window.releaseTimer.Tick+=(sender,args)=>{if((GetAsyncKeyState(1)&0x8000)==0){window.Hide();window.releaseTimer.Stop();}};
   var reader=new System.Threading.Thread(()=>{
    string line;
    while((line=Console.ReadLine())!=null){
     var request=line.Split(new[]{'|'},5);
     int x,y,w,h;
     if(request.Length!=5||!int.TryParse(request[0],out x)||!int.TryParse(request[1],out y)||!int.TryParse(request[2],out w)||!int.TryParse(request[3],out h))continue;
     window.BeginInvoke(new Action(()=>{
      if(!IsWinRARDragging())return;
      try{
       var destination=System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(request[4]));
       window.BindFolder(destination);
       window.Bounds=new Rectangle(x,y,w,h);
       window.Show();
       window.releaseTimer.Start();
      }catch{window.Hide();}
     }));
    }
    try{window.BeginInvoke(new Action(window.Close));}catch(InvalidOperationException){}
   });
   reader.IsBackground=true;
   reader.Start();
   Application.Run();
  }
 }
 public ArchiveDropWindow(string folder) {
  this.folder=folder;
  Text="Drop from WinRAR — Nothing Explorer";
  ClientSize=new Size(620,330);
  StartPosition=FormStartPosition.CenterScreen;
 }
 protected override void OnShown(EventArgs args) {
  base.OnShown(args);
  try {
  if(automatic)return;
  BindFolder(folder);
  Marshal.ThrowExceptionForHR(RegisterDragDrop(Handle,this));
  ShowWindow(Handle,5);
  
  } catch(Exception e){MessageBox.Show(this,e.Message,"Could not open the Windows drop target",MessageBoxButtons.OK,MessageBoxIcon.Error);Close();}
 }
 void BindFolder(string destination){
  if(target!=null){Marshal.ReleaseComObject(target);target=null;}
  var folderId=typeof(IShellDropFolder).GUID;
  var targetId=typeof(INativeDropTarget).GUID;
  IntPtr pidl;uint attributes;
  Marshal.ThrowExceptionForHR(SHParseDisplayName(destination,IntPtr.Zero,out pidl,0,out attributes));
  try {
   IShellDropFolder item;
   Marshal.ThrowExceptionForHR(SHBindToObject(IntPtr.Zero,pidl,IntPtr.Zero,ref folderId,out item));
   try { Marshal.ThrowExceptionForHR(item.CreateViewObject(Handle,ref targetId,out target)); }
   finally { Marshal.ReleaseComObject(item); }
  } finally { Marshal.FreeCoTaskMem(pidl); }
 }
 protected override void OnPaint(PaintEventArgs args) {
  base.OnPaint(args);
  var area=ClientRectangle;
  area.Inflate(-24,-24);
  TextRenderer.DrawText(args.Graphics,"Drop files from WinRAR here"+Environment.NewLine+Environment.NewLine+folder,Font,area,ForeColor,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.WordBreak|TextFormatFlags.NoPrefix);
 }
 protected override void OnFormClosed(FormClosedEventArgs args) {
  RevokeDragDrop(Handle);
  if(target!=null)Marshal.ReleaseComObject(target);
  if(automatic)Application.ExitThread();
  base.OnFormClosed(args);
 }
 int INativeDropTarget.DragEnter(IDataObjectNative data,uint keys,DropPoint point,ref uint effect) {
  int result=target.DragEnter(data,keys,point,ref effect);
  return result;
 }
 int INativeDropTarget.DragOver(uint keys,DropPoint point,ref uint effect) { return target.DragOver(keys,point,ref effect); }
 int INativeDropTarget.DragLeave() { var result=target.DragLeave();if(automatic)Hide();return result; }
 int INativeDropTarget.Drop(IDataObjectNative data,uint keys,DropPoint point,ref uint effect) {
  try { return target.Drop(data,keys,point,ref effect); } finally { if(automatic)Hide(); }
 }
 public static void Run(string folder) { Application.OleRequired(); Application.Run(new ArchiveDropWindow(folder)); }
}


