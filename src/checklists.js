const categories=['韓國零食','泡麵','美妝保養','服飾','伴手禮','其他'];
const defaults=['護照效期與入境規定','機票確認','確認住宿入住方式','天空膠囊預約','海岸列車時刻確認','Skyline Luge 營業時間確認','松島纜車營業資訊','Spa Haesurang 營業資訊','廣安里無人機秀公告','交通卡準備','網路或 eSIM','換錢準備','機場交通安排','行動電源及行李準備'];
const keys={shopping:'busan-v4-shopping',preparation:'busan-v4-preparation'};
const state={};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
for(const kind of Object.keys(keys)){try{const value=JSON.parse(localStorage.getItem(keys[kind]));if(Array.isArray(value)&&value.every(x=>typeof x.id==='string'&&typeof x.name==='string'&&typeof x.done==='boolean'))state[kind]=value;}catch{}state[kind]??=kind==='shopping'?[]:defaults.map((name,i)=>({id:'prep-'+i,name,done:false,category:''}));}
const savedStay=state.preparation.find(row=>row.id==='prep-2'&&row.name==='Airbnb 住宿確認');
if(savedStay)savedStay.name=defaults[2];
let notify=()=>{};
function save(kind){try{localStorage.setItem(keys[kind],JSON.stringify(state[kind]));}catch{notify('無法儲存：清單僅保留於本次瀏覽。');}}
export function checklist(kind){const rows=state[kind];return `<section id="${kind}" class="list-section"><h2>${kind==='shopping'?'購物清單':'行前準備清單'}</h2><p>資料只儲存在目前裝置，不會自動同步其他旅伴。</p><p class="list-count" role="status">完成 ${rows.filter(x=>x.done).length}／${rows.length}</p><form data-list-add="${kind}" class="list-form"><label>新增項目<input name="name" maxlength="120" required placeholder="輸入項目名稱"></label>${kind==='shopping'?`<label>分類<select name="category">${categories.map(c=>`<option>${c}</option>`).join('')}</select></label>`:''}<button class="chip">新增</button></form><div class="list-rows">${rows.map(row=>`<div class="list-row"><label><input type="checkbox" data-check="${kind}" data-id="${esc(row.id)}" ${row.done?'checked':''}><span>${esc(row.name)}<small>${kind==='shopping'?esc(row.category):row.done?'已自行確認':'待確認'}</small></span></label>${kind==='shopping'?`<button class="chip" data-edit="${row.id}" aria-label="修改 ${esc(row.name)}">修改</button><button class="chip" data-delete="${row.id}" aria-label="刪除 ${esc(row.name)}">刪除</button>`:''}</div>`).join('')||'<p class="subtle">清單還是空的，先加入想帶回家的小東西。</p>'}</div></section>`;}
function refresh(kind){const section=document.getElementById(kind);if(section)section.outerHTML=checklist(kind);}
export function bindChecklists(toast){notify=toast;
 document.addEventListener('submit',e=>{const kind=e.target.dataset.listAdd;if(!kind)return;e.preventDefault();const form=new FormData(e.target),name=String(form.get('name')||'').trim();if(!name)return;state[kind].push({id:crypto.randomUUID(),name,category:form.get('category')||'',done:false});save(kind);refresh(kind);document.querySelector(`[data-list-add="${kind}"] input`).focus();});
 document.addEventListener('change',e=>{const kind=e.target.dataset.check;if(!kind)return;const row=state[kind].find(x=>x.id===e.target.dataset.id);if(row){row.done=e.target.checked;save(kind);refresh(kind);}});
 document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.delete){state.shopping=state.shopping.filter(x=>x.id!==b.dataset.delete);save('shopping');refresh('shopping');}
 if(b.dataset.edit){const row=state.shopping.find(x=>x.id===b.dataset.edit),parent=b.closest('.list-row');parent.innerHTML=`<form class="list-form" data-edit-form="${esc(row.id)}"><label>項目名稱<input name="name" maxlength="120" value="${esc(row.name)}" required></label><label>分類<select name="category">${categories.map(c=>`<option ${c===row.category?'selected':''}>${c}</option>`).join('')}</select></label><button class="chip">儲存修改</button><button type="button" class="chip" data-cancel-edit>取消</button></form>`;parent.querySelector('input').focus();}
 if(b.hasAttribute('data-cancel-edit'))refresh('shopping');});
 document.addEventListener('submit',e=>{const id=e.target.dataset.editForm;if(!id)return;e.preventDefault();const form=new FormData(e.target),name=String(form.get('name')||'').trim();if(!name)return;Object.assign(state.shopping.find(x=>x.id===id),{name,category:form.get('category')});save('shopping');refresh('shopping');});
}

