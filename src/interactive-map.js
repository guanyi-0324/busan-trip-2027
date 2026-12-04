import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {dayColors,hasCoordinates,visits} from './utils/journey.js';
import {maps} from './utils/maps.js';
const esc=s=>String(s??'待確認').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roles={preferred:'首選',alternative:'備選',equal:'平行候選',emergency:'應急選擇',scheduled:'行程'};
const icon=p=>({exchange:'💱',transport:'🚆',lodging:'⌂',shopping:'🛍'}[p.placeType]||(p.price?'🍴':'📍'));
let map;
export function disposeMap(){if(map){map.off();map.stop();map.remove();map=null;}}

function createMap(container, onTileError){
 const instance=L.map(container,{scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false}).setView([35.16,129.09],11);
 const tile=L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(instance);
 if(onTileError)tile.on('tileerror',onTileError);
 return instance;
}

export function mountStopMap(container,places,popupContent){
 map=createMap(container);
 const stops=places.filter(hasCoordinates);
 for(const stop of stops){
  L.marker([stop.latitude,stop.longitude],{
   title:stop.nameZh,
   icon:L.divIcon({className:'journey-marker',html:'<span style="background:#dbeaf1">📍</span>',iconSize:[42,44],iconAnchor:[21,44]})
  }).addTo(map).bindPopup(() => popupContent(stop),{maxWidth:240});
 }
 if(stops.length)map.fitBounds(stops.map(stop=>[stop.latitude,stop.longitude]),{padding:[30,30],maxZoom:14});
}
export function mapShell(data,day,area){return `<span class="eyebrow">FIVE DAYS BY THE SEA</span><h1>五天彩色旅行地圖</h1><div class="map-filters" aria-label="地圖日期篩選"><button class="chip" data-map-day="0" aria-pressed="${!day}">全部五天</button>${data.days.map(d=>`<button class="chip day-filter" style="--day:${dayColors[d.dayNumber-1]}" data-map-day="${d.dayNumber}" aria-pressed="${day===d.dayNumber}">3/${9+d.dayNumber} · Day ${d.dayNumber}</button>`).join('')}</div><p class="notice">虛線為「行程順序示意線」，不是道路或真實鐵道路線。候選餐廳與換錢點不串入確定路線；缺少座標的行程不會補畫。</p><label class="area-toggle"><input id="map-areas" type="checkbox" ${area?'checked':''}> 顯示主要活動區域（視覺分區，非行政邊界）</label><div id="journey-map" aria-label="可縮放的釜山互動地圖"></div><p id="map-status" role="status" class="subtle">地圖底圖需要網路；下方仍可使用全部地點連結。</p><p class="subtle">📍 景點 · 🍴 餐廳 · ⌂ 住宿 · 🚆 交通 · 💱 換錢 · 🛍 購物<br>實線框：行程／首選；虛線框：備選；點線框：平行候選。地圖代表位置不是入口或出口。＋ 表示相鄰地點，點擊查看全部資訊，放大可分開。</p><div id="map-place-list"></div>`;}
export function mountMap(data,day,area,buttons,lodgingDetails,onDay){const all=visits(data,day),grouped=new Map();
 for(const v of all){const key=v.place.placeType==='lodging'?v.id:hasCoordinates(v.place)?v.place.latitude+','+v.place.longitude:v.id;if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(v);}
 const summary=vs=>vs.map(v=>`<p><span class="day-dot" style="background:${dayColors[v.day-1]}"></span>Day ${v.day} · ${esc(v.activity.displayTime||v.activity.timeLabel)} · ${roles[v.role]}<br><button class="chip" data-jump-day="${v.day}">查看當日詳細行程</button></p>`).join('');
 const card=vs=>{const unique=[...new Map(vs.map(v=>[v.id,v.place])).values()];return unique.map(p=>p.placeType==='lodging'?`<h3>${esc(p.nameZh)}</h3>${lodgingDetails(p)}<p><a class="chip" href="${esc(p.coordinateSource)}" target="_blank" rel="noopener noreferrer">座標來源 ↗</a></p>`:`<h3>${esc(p.nameZh)}</h3><p class="korean">${esc(p.nameKo)}</p><p>${esc(p.description)}</p><p class="subtle">類型：${esc(p.placeType||p.category)}<br>地址：${esc(p.address)}<br>營業：${esc(p.hours)}</p>${p.nameKo?`<button class="chip" data-copy-ko="${esc(p.nameKo)}">複製韓文名稱</button>`:''}${buttons(p)}${p.coordinateSource?`<a class="chip" href="${esc(p.coordinateSource)}" target="_blank" rel="noopener noreferrer">代表座標來源 ↗</a>`:''}`).join('')+summary(vs);};
 const known=[...grouped.values()].filter(vs=>hasCoordinates(vs[0].place)),pending=[...grouped.values()].filter(vs=>!hasCoordinates(vs[0].place));
 document.getElementById('map-place-list').innerHTML=`<h2>待確認地點（${pending.length}）</h2><p>尚未確認座標，不放置精確標記。</p><div class="restaurant-grid">${pending.map(vs=>`<details class="restaurant"><summary>${icon(vs[0].place)} ${esc(vs[0].place.nameZh)} · 待確認</summary>${card(vs)}</details>`).join('')}</div><h2>已列代表位置（${known.length}）</h2><div class="restaurant-grid">${known.map(vs=>`<details class="restaurant"><summary>${vs[0].place.placeType==='lodging'?'⌂ ':''}${esc(vs[0].place.nameZh)}</summary>${card(vs)}</details>`).join('')}</div>`;
 map=createMap('journey-map',()=>{const s=document.getElementById('map-status');if(s)s.textContent='底圖載入失敗，請檢查網路；可使用下方地點與外部地圖連結。';});
 for(const d of data.days.filter(d=>!day||d.dayNumber===day)){const route=visits(data,d.dayNumber).filter(v=>v.role==='scheduled'),color=dayColors[d.dayNumber-1];let previous=null;for(const v of route){if(!hasCoordinates(v.place)){previous=null;continue;}const point=[v.place.latitude,v.place.longitude];if(previous&&(previous[0]!==point[0]||previous[1]!==point[1]))L.polyline([previous,point],{color,weight:3,dashArray:'6 9',opacity:.8}).addTo(map).bindTooltip('行程順序示意線 · 非實際導航');previous=point;}
 if(area){const local=route.filter(v=>hasCoordinates(v.place)&&v.place.placeType!=='transport');const unique=[...new Map(local.map(v=>[v.id,v.place])).values()];if(unique.length>=2){for(const p of unique)L.circle([p.latitude,p.longitude],{radius:350,color,weight:1,fillOpacity:.1,interactive:false}).addTo(map);}}}
 if(known.length)map.fitBounds(known.map(v=>[v[0].place.latitude,v[0].place.longitude]),{padding:[35,35],maxZoom:14});
 const markers=L.layerGroup().addTo(map);function drawMarkers(){markers.clearLayers();const clusters=[];for(const vs of known){if(vs[0].place.placeType==='lodging')continue;const point=map.latLngToLayerPoint([vs[0].place.latitude,vs[0].place.longitude]);const nearby=clusters.find(c=>point.distanceTo(map.latLngToLayerPoint([c[0].place.latitude,c[0].place.longitude]))<48);if(nearby)nearby.push(...vs);else clusters.push([...vs]);} const stays=known.filter(vs=>vs[0].place.placeType==='lodging');for(const vs of [...clusters,...stays]){const p=vs[0].place,days=[...new Set(vs.map(v=>v.day))],color=days.length===1?dayColors[days[0]-1]:'conic-gradient('+days.map((d,i)=>dayColors[d-1]+' '+(i/days.length*100)+'% '+((i+1)/days.length*100)+'%').join(',')+')',border=vs.every(v=>v.role==='equal')?'dotted':vs.every(v=>['alternative','emergency'].includes(v.role))?'dashed':'solid';
 const marker=L.marker([p.latitude,p.longitude],{zIndexOffset:p.placeType==='lodging'?1000:0,title:vs.some(v=>v.id!==vs[0].id)?'相鄰地點 · '+p.nameZh:p.nameZh,icon:L.divIcon({className:p.placeType==='lodging'?'journey-marker lodging-marker':'journey-marker',html:`<span style="background:${color};border-style:${border}">${new Set(vs.map(v=>v.id)).size>1?'＋':icon(p)}<small>${days.join('/')}</small></span>`,iconSize:[42,44],iconAnchor:[21,44]})}).addTo(markers);
 const popup=document.createElement('div');popup.innerHTML=card(vs);marker.bindPopup(popup,{maxWidth:320,maxHeight:360});}
}drawMarkers();map.on('zoomend',drawMarkers);
 document.querySelectorAll('[data-jump-day]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();onDay(+b.dataset.jumpDay);});
 map.on('popupopen',()=>document.querySelectorAll('.leaflet-popup [data-jump-day]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();onDay(+b.dataset.jumpDay);}));
}

