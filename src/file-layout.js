(function(root){
 function createdSection(timestamp, now=new Date()){
  if(!timestamp)return 'Unknown date';
  const date=new Date(timestamp);
  const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const yesterday=new Date(today);yesterday.setDate(today.getDate()-1);
  const week=new Date(today);week.setDate(today.getDate()-(today.getDay()+6)%7);
  if(date>=today&&date.toDateString()===today.toDateString())return 'Today';
  if(date>=yesterday&&date<today)return 'Yesterday';
  if(date>=week&&date<yesterday)return 'Earlier this week';
  return date.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
 }
 function groupKey(e,mode){switch(mode){case 'created-sections':return createdSection(e.created);case 'type':return e.directory?'Folders':e.type||((e.extension||'File').toUpperCase()+' files');case 'name':return /^[a-z]/i.test(e.name)?e.name[0].toUpperCase():'#';case 'date':return e.modified?new Date(e.modified).toLocaleDateString(undefined,{year:'numeric',month:'long'}):'Unknown date';case 'size':return e.directory?'Folders':e.size<1024*1024?'Under 1 MB':e.size<100*1024*1024?'1–100 MB':'Over 100 MB';default:return '';}}
 function build(items,{columns=1,stride=43,padding=7,group='none'}={}){const boxes=[],headers=[];let y=padding,start=0;while(start<items.length){const key=groupKey(items[start],group);let end=start+1;if(group==='none')end=items.length;else while(end<items.length&&groupKey(items[end],group)===key)end++;if(key){headers.push({name:key,count:end-start,top:y});y+=34;}for(let i=start;i<end;i++)boxes.push({top:y+Math.floor((i-start)/columns)*stride,column:(i-start)%columns});y+=Math.ceil((end-start)/columns)*stride+(key?8:0);start=end;}return {boxes,headers,height:y+padding};}
 function range(boxes,top,bottom,stride,overscan=4,columns=1){let low=0,high=boxes.length;while(low<high){const mid=(low+high)>>1;if(boxes[mid].top+stride<top)low=mid+1;else high=mid;}const first=Math.max(0,low-overscan*columns);low=first;high=boxes.length;while(low<high){const mid=(low+high)>>1;if(boxes[mid].top<=bottom)low=mid+1;else high=mid;}return {first,end:Math.min(boxes.length,low+overscan*columns)};}
 const api={groupKey,build,range};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FileLayout=api;
})(globalThis);
