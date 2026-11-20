import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {koreaDate,todayIndex} from '../src/utils/dates.js';
import {maps} from '../src/utils/maps.js';
import {visits,hasCoordinates,dayColors} from '../src/utils/journey.js';
const read=n=>JSON.parse(fs.readFileSync('public/data/'+n+'.json','utf8'));
const trip=read('trip'),days=read('itinerary'),restaurants=read('restaurants'),places=read('places'),groups=read('restaurant-groups'),data={trip,days,restaurants,places,groups};
const baseline=JSON.parse(fs.readFileSync('tests/fixtures/v36-itinerary.json','utf8')),oldGroups=JSON.parse(fs.readFileSync('tests/fixtures/v36-groups.json','utf8'));
const lodgingOrigins=['day2-1','day3-2','day4-2','day4-7','day5-5'];
const lodgingDestinations=['day1-4','day1-8','day2-11','day3-8','day4-5','day4-12'];
test('V3.6 dates, order, time slots and non-lodging activity fields are preserved',()=>{
 const lodgingTitles=new Set(['day1-8','day2-1','day2-11','day3-8','day4-12','day5-3']);
 for(let i=0;i<5;i++){
  assert.equal(days[i].date,baseline[i].date);
  const original=days[i].activities.filter(a=>a.id!=='day1-exchange');
  assert.deepEqual(original.map(a=>a.id),baseline[i].activities.map(a=>a.id));
  for(let j=0;j<original.length;j++){
   const copy=structuredClone(original[j]),previous=baseline[i].activities[j];
   delete copy.routePlaceIds;
   delete copy.transitGuide;
   if(lodgingTitles.has(copy.id))copy.title=previous.title;
   if(copy.transport){
    for(const [direction,ids] of [['from',lodgingOrigins],['to',lodgingDestinations]]){
     if(!ids.includes(copy.id))continue;
     assert.equal(copy.transport[direction+'PlaceId'],trip.lodging.id);
     delete copy.transport[direction+'PlaceId'];
     copy.transport[direction]=previous.transport[direction];
    }
    if(['day1-8','day2-11'].includes(copy.id))copy.transport.duration=previous.transport.duration;
    if(previous.transport.note.includes('住宿地址未核實'))copy.transport.note=previous.transport.note;
   }
   assert.deepEqual(copy,previous);
  }
 }
 assert.deepEqual(days.map(d=>d.activities.length),[9,11,8,12,7]);
});
test('traveler counts follow the five trip dates',()=>{
 assert.deepEqual(days.map(({date,travelers})=>[date,travelers]),[
  ['2027-03-10',5],['2027-03-11',5],['2027-03-12',5],['2027-03-13',4],['2027-03-14',4]
 ]);
 assert.equal('travelers' in trip,false);
});
test('all restaurant roles preserved; youth intestines is fourth backup only',()=>{
 for(const [id,group] of Object.entries(oldGroups))assert.deepEqual(groups[id].filter(g=>g.restaurantId!=='youth-intestines'),group);
 assert.deepEqual(groups['d4-lunch'][4],{restaurantId:'youth-intestines',role:'alternative'});
 assert.equal(groups['d4-lunch'][0].role,'preferred');
});
test('exchange candidates limited to two and remain flexible',()=>{
 const a=days[0].activities.find(a=>a.id==='day1-exchange');
 assert.deepEqual(a.candidatePlaceIds,['money-box','money-planet']);assert.equal(a.startTime,null);assert.equal(a.timeStatus,'flexible');
 assert.deepEqual(places.filter(p=>p.placeType==='exchange').map(p=>p.id),a.candidatePlaceIds);
});
test('references, source-backed coordinates and safe search links',()=>{
 const ids=new Set([...places,...restaurants,trip.lodging].map(p=>p.id));assert.equal(ids.size,places.length+restaurants.length+1);
 for(const d of days)for(const a of d.activities){for(const id of [a.transport?.fromPlaceId,a.transport?.toPlaceId,a.placeId,...a.routePlaceIds||[],...a.candidatePlaceIds||[]].filter(Boolean))assert.ok(ids.has(id));if(a.restaurantGroupId)assert.ok(groups[a.restaurantGroupId]);}
 for(const group of Object.values(groups))for(const g of group)assert.ok(restaurants.some(r=>r.id===g.restaurantId));
 for(const p of [...places,...restaurants]){if(p.latitude!=null||p.longitude!=null){assert.ok(hasCoordinates(p));assert.ok(p.latitude>34&&p.latitude<36);assert.ok(p.longitude>128&&p.longitude<130);assert.equal(new URL(p.coordinateSource).protocol,'https:');}for(const u of [maps(p).google,maps(p).naver,p.instagramUrl,p.bookingUrl].filter(Boolean))assert.equal(new URL(u).protocol,'https:');}
 for(const id of ['money-planet','youth-intestines'])assert.equal(hasCoordinates([...places,...restaurants].find(p=>p.id===id)),false);
 const unknown={nameZh:'待確認店',latitude:35,longitude:129,address:'猜測地址',verificationStatus:'unverified'};assert.ok(maps(unknown).google.includes(encodeURIComponent('待確認店')));
});
test('map filtering and cross-day visits retain every occurrence',()=>{
 const all=visits(data);assert.ok(all.some(v=>v.day===1&&v.id==='airport'));assert.ok(all.some(v=>v.day===5&&v.id==='airport'));
 for(let d=1;d<=5;d++)assert.ok(visits(data,d).every(v=>v.day===d));
 assert.equal(visits(data,1).filter(v=>v.place.placeType==='exchange').length,2);
 assert.equal(visits(data,4).find(v=>v.id==='youth-intestines').role,'alternative');
 assert.deepEqual(dayColors,['#E99B75','#3E91CE','#40A48B','#9675D1','#D3A43F']);
});
test('subway itinerary retains transport options and all original station stops',()=>{
 const a=days[0].activities.find(a=>a.id==='day1-4');assert.equal(a.transport.mode,'大型計程車');assert.deepEqual(a.routePlaceIds,['airport-station','sasang-station','haeundae-station']);assert.ok(a.transitGuide.steps.join('').includes('장산'));assert.ok(a.transitGuide.fare.includes('2027'));
});
test('confirmed accommodation provides the same address and route point across five days',()=>{
 const stay=trip.lodging;
 assert.equal(stay.bookingStatus,'已預訂');
 assert.equal(stay.name,'海雲台住宿');
 assert.deepEqual([stay.checkIn,stay.checkOut,stay.nights],['2027-03-10','2027-03-14',4]);
 assert.ok(hasCoordinates(stay));
 assert.equal(new URL(stay.coordinateSource).protocol,'https:');
 const google=new URL(stay.googleMapsUrl);
 assert.equal(google.origin,'https://www.google.com');
 assert.equal(google.pathname,'/maps/search/');
 assert.equal(google.searchParams.get('api'),'1');
 assert.equal(google.searchParams.get('query'),stay.address);
 for(let day=1;day<=5;day++){
  const route=visits(data,day).filter(v=>v.role==='scheduled');
  const start=day===1?'airport':stay.id,end=day===5?'airport':stay.id;
  assert.equal(route[0].id,start);
  assert.equal(route.at(-1).id,end);
  assert.ok(route.some(v=>v.id===stay.id&&v.place.address===stay.address));
 }
 assert.ok(!JSON.stringify(days).includes(stay.address));
});
test('Korea date boundaries',()=>{assert.equal(koreaDate(new Date('2027-03-09T15:00:00Z')),'2027-03-10');assert.equal(todayIndex(days,new Date('2027-03-13T15:00:00Z')),4);assert.equal(todayIndex(days,new Date('2027-03-14T15:00:00Z')),-1);});
