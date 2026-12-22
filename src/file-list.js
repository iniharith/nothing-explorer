function driveCapacityMarkup(drive){
 const total=Number(drive.total),free=Number(drive.free);
 if(!Number.isFinite(total)||total<=0||!Number.isFinite(free)||free<0)return '<span class="drive-capacity unavailable">No media / space unavailable</span>';
 const available=Math.min(total,free),used=total-available,percent=100*used/total;
 return `<span class="drive-capacity${percent>=90?' low-space':''}"><progress max="100" value="${percent}" aria-label="${esc(drive.name)} used space" aria-valuetext="${esc(size(used)+' used of '+size(total))}"></progress><span>${size(available)} free of ${size(total)}</span><span class="drive-used">${size(used)} used · ${Math.round(percent)}%</span></span>`;
}
class FileListViewport{
 constructor(area,container){this.area=area;this.container=container;this.items=[];this.rows=new Map();this.pending=false;this.force=false;this.onMount=()=>{};this.metrics={mounted:0,total:0,patches:0,maxPatchMs:0};area.classList.add('virtual-list');area.addEventListener('scroll',()=>this.schedule(),{passive:true});new ResizeObserver(()=>{this.force=true;this.schedule();}).observe(area);}
 layout(){const p=globalThis.presentation||{},density={small:[96,132,122],medium:[116,162,152],large:[152,194,184],extra:[216,258,248]}[p.density||'medium'];const grid=this.area.classList.contains('grid');const width=this.area.clientWidth;if(tab()?.path==='shell:computer'){const columns=grid?Math.max(1,Math.floor((width-23)/290)):1;return {grid,columns,stride:grid?124:76,rowHeight:grid?114:72,padding:grid?16:7,width:grid?(width-32-(columns-1)*9)/columns:width-28,listTop:grid?0:35};}const columns=grid?Math.max(1,Math.floor((width-23)/density[0])):1;return {grid,columns,stride:grid?density[1]:p.compact?31:43,rowHeight:grid?density[2]:p.compact?29:41,padding:grid?16:7,width:grid?(width-32-(columns-1)*9)/columns:width-28,listTop:grid?0:35};}
 setItems(items){this.area.classList.toggle('computer-view',tab()?.path==='shell:computer');this.items=items;this.force=true;this.geometryKey='';this.patch();}
 schedule(){if(this.pending)return;this.pending=true;FrameClock.once(()=>{this.pending=false;this.patch();});}
 row(entry,index){const row=document.createElement('div');row.className='entry'+(entry.directory?' folder':'');row.draggable=true;row.setAttribute('role','option');row.title=entry.namespaceItem?(entry.originalLocation||entry.name):entry.path;const drive=driveLocations.find(d=>d.path.toLowerCase()===entry.path.toLowerCase());const p=globalThis.presentation||{columns:['name','modified','type','size'],extensions:true};const name=drive?.name||(p.extensions||entry.directory?entry.name:entry.name.replace(/\.[^.]+$/,''));const values={modified:!drive&&entry.modified>0?new Date(entry.modified).toLocaleDateString(): '—',created:!drive&&entry.created>0?new Date(entry.created).toLocaleDateString():'—',type:entry.type||(entry.directory?'File folder':(entry.extension.toUpperCase()||'')+' file'),size:drive?(drive.total>0?size(drive.total):'Unavailable'):entry.directory?'—':size(entry.size)};row.innerHTML=p.columns.map(key=>key==='name'?`<div class="filename"><span class="file-art">${icon(drive?'drive':entry.directory?'folder':'file')}</span><span class="entry-label"><span>${esc(name)}</span>${drive?driveCapacityMarkup(drive):''}</span></div>`:`<span class="metadata ${key}">${esc(values[key])}</span>`).join('');return row;}
 patch(){const started=performance.now(),m=this.layout(),items=this.items,groupMode=currentGroupMode();const geometryKey=[m.columns,m.stride,m.padding,groupMode].join('|');if(this.geometryKey!==geometryKey){this.geometry=FileLayout.build(items,{columns:m.columns,stride:m.stride,padding:m.padding,group:groupMode});this.geometryKey=geometryKey;}const geometry=this.geometry;this.container.style.height=geometry.height+'px';
  if(!items.length){
   for(const row of this.rows.values())row.remove();
   this.rows.clear();
   const search=$('#search').value.trim();
   const message=search?'No matches for “'+search+'”. Try a different search or clear it.'
     :entries.length?'No visible items. Show hidden items to see the rest.'
     :tab()?.path.startsWith('shell:')?'No items in this location.':'This folder is empty.';
   let empty=this.container.querySelector('.empty');
   if(!empty){
    empty=document.createElement('div');
    empty.className='empty';
    empty.setAttribute('role','status');
    this.container.replaceChildren(empty);
   }
   if(empty.textContent!==message)empty.textContent=message;
   this.container.style.height='120px';
   this.metrics.mounted=0;
   return;
  }
  this.container.querySelector('.empty')?.remove();const top=this.area.scrollTop-m.listTop,bottom=top+this.area.clientHeight;const {first,end}=FileLayout.range(geometry.boxes,top,bottom,m.stride,4,m.columns);const needed=new Set();let mounted=false;
  for(let i=first;i<end;i++){const e=items[i],drive=driveLocations.find(d=>d.path.toLowerCase()===e.path.toLowerCase()),key=e.path+'\0'+e.modified+'\0'+e.size+'\0'+(drive?drive.free+':'+drive.total:'');needed.add(key);let row=this.rows.get(key);if(!row){row=this.row(e,i);this.rows.set(key,row);this.container.append(row);mounted=true;}row.dataset.index=i;row.setAttribute('aria-posinset',i+1);row.setAttribute('aria-setsize',items.length);const chosen=selected.has(e.path);row.classList.toggle('selected',chosen);row.setAttribute('aria-selected',String(chosen));row.style.height=m.rowHeight+'px';row.style.width=m.width+'px';row.style.left=(m.grid?16+geometry.boxes[i].column*(m.width+9):14)+'px';row.style.top=geometry.boxes[i].top+'px';row.classList.toggle('keyboard-focus',i===focusIndex&&document.activeElement===this.container);}
  for(const [key,row] of this.rows)if(!needed.has(key)){row.remove();this.rows.delete(key);}
  this.container.querySelectorAll('.file-group-heading').forEach(el=>el.remove());for(const group of geometry.headers){if(group.top+34<top-100||group.top>bottom+100)continue;const heading=document.createElement('div');heading.className='file-group-heading';heading.style.top=group.top+'px';if(groupMode==='created-sections'){heading.classList.add('date-section-heading');heading.setAttribute('role','heading');heading.setAttribute('aria-level','2');heading.textContent=group.name;}else heading.textContent=group.name+' · '+group.count;this.container.append(heading);}
  if(mounted||this.force){this.force=false;this.onMount();}this.metrics.mounted=this.rows.size;this.metrics.total=items.length;this.metrics.patches++;this.metrics.maxPatchMs=Math.max(this.metrics.maxPatchMs,performance.now()-started);
 }
 ensure(index){this.patch();const m=this.layout(),top=m.listTop+(this.geometry.boxes[index]?.top||0),bottom=top+m.stride;if(top<this.area.scrollTop+m.listTop)this.area.scrollTop=top-m.listTop;else if(bottom>this.area.scrollTop+this.area.clientHeight)this.area.scrollTop=bottom-this.area.clientHeight;this.patch();}
}
const fileViewport=new FileListViewport($('#file-area'),$('#files'));
fileViewport.onMount=()=>loadThumbnails();
render=function(){const items=visible();fileViewport.setItems(items);$('#count').textContent=items.length+' items';$('#selection-count').textContent=selected.size?selected.size+' selected':'';updateButtons();preview();syncSearchClear();};
const virtualAction=action;
action=async function(cmd){const result=await virtualAction(cmd);if(cmd==='grid-view'||cmd==='list-view'){fileViewport.force=true;fileViewport.patch();}return result;};
