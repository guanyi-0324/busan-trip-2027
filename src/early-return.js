import { maps } from './utils/maps.js';
import { mountStopMap, disposeMap } from './interactive-map.js';
import './early-return.css';

const won = new Intl.NumberFormat('zh-TW');
const money = value => '₩' + won.format(value);
const range = ({ min, max = min, from }) =>
  money(min) + (max !== min ? '～' + won.format(max) : '') + (from ? ' 起' : '');

export function planTotal(plan, { commonFeeIds, fees }) {
  return [...commonFeeIds, plan.airportFeeId].reduce((total, id) => {
    const fee = fees[id];
    return {
      min: total.min + fee.min,
      max: total.max + (fee.max ?? fee.min),
      from: total.from || Boolean(fee.from)
    };
  }, { min: 0, max: 0, from: false });
}

export function fareDifference(first, second, fees) {
  // Shared costs cancel. Compare the low and high estimates across independent fares.
  const a = fees[first.airportFeeId];
  const b = fees[second.airportFeeId];
  return {
    min: Math.max(0, a.min - (b.max ?? b.min), b.min - (a.max ?? a.min)),
    max: Math.max((a.max ?? a.min) - b.min, (b.max ?? b.min) - a.min)
  };
}

export function renderEarlyReturn(planData, day, trip, places, { esc, link }) {
  const { travelers, flight, confirmation, morning, locker, breakfast, lines, plans, fees, navigation } = planData;
  const activities = new Map(day.activities.map(activity => [activity.id, activity]));
  const stay = { ...trip.lodging, nameZh: trip.lodging.name };
  const locations = new Map([...places, stay, ...breakfast].map(place => [place.id, place]));
  for (const [id, place] of Object.entries(navigation.places)) locations.set(id, { id, ...place });

  const destination = locations.get(flight.destinationId);
  const tentative = flight.status === 'tentative';
  const before = esc(flight.arriveBefore) + ' 前';
  const placeName = place => esc(place.nameZh) + (place.nameKo ? ' <span lang="ko">' + esc(place.nameKo) + '</span>' : '');
  const navLinks = place => {
    const urls = maps(place);
    return link(place.googleMapsUrl || urls.google, 'Google Maps') + link(urls.naver, 'Naver Map');
  };
  const references = sources => sources.map(source => link(source.url, esc(source.title))).join('');
  const bulletList = items => '<ul class="notes">' + items.map(item => '<li>' + esc(item) + '</li>').join('') + '</ul>';
  const schedule = rows => '<dl class="early-schedule">' + rows.map(([time, label]) =>
    '<div><dt>' + esc(time) + '</dt><dd>' + esc(label) + '</dd></div>').join('') + '</dl>';
  const officialRow = ({ id, timeField = 'timeLabel', prefix = '', detail }) => {
    const activity = activities.get(id);
    return [activity[timeField], prefix + activity.title + (detail ? '（' + detail + '）' : '')];
  };
  const table = (caption, headers, rows) => '<table class="early-table"><caption>' + esc(caption) +
    '</caption><thead><tr>' + headers.map(header => '<th scope="col">' + esc(header) + '</th>').join('') +
    '</tr></thead><tbody>' + rows.map(([label, ...values]) => '<tr><th scope="row">' + esc(label) +
    '</th>' + values.map(value => '<td>' + esc(value) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';

  const route = ({ start, legs }) => `
    <ol class="early-route">
      <li><strong>${placeName(locations.get(start))}</strong></li>
      ${legs.map(leg => {
        const line = lines[leg.lineId];
        return `<li data-line-color="${esc(line.color)}">
          <div><span aria-hidden="true">↓ </span>${esc(line.name)}${leg.direction ? ' · 往 ' + esc(leg.direction) : ''}${leg.duration ? ' · 約 ' + esc(leg.duration) : ''}</div>
          <strong>${placeName(locations.get(leg.to))}</strong>
          ${leg.note ? '<small>' + esc(leg.note) + '</small>' : ''}
        </li>`;
      }).join('')}
    </ol>`;

  const breakfastCard = place => `
    <article class="restaurant">
      <h4>${esc(place.nameZh)} ${place.preferred ? '<span class="tag orange">首選</span>' : ''}</h4>
      <p class="korean" lang="ko">${esc(place.nameKo)}</p>
      <p>參考營業時間 ${esc(place.hours)}${place.closed ? ' · 參考公休日 ' + esc(place.closed) : ''}</p>
      <p>推薦 ${esc(place.dishes.join('、'))}</p>
      <p class="price">${esc(range(place.budget))}／人</p>
      ${place.note ? '<p>' + esc(place.note) + '</p>' : ''}
      <div class="links">${link(maps(place).naver, 'Naver Map')}${place.reference ? references([place.reference]) : ''}</div>
    </article>`;

  const planLabel = plan => '方案 ' + plan.letter + ' · ' + plan.name;
  const departure = activities.get(planData.spaActivityId).startTime;
  const compared = key => plans.map(plan => plan[key]);
  const compareRows = [
    ['推薦順序', ...compared('priority')],
    ['建議離開汗蒸幕', ...compared('leave')],
    ['機場交通費', ...plans.map(plan => range(fees[plan.airportFeeId]))],
    ['預估交通時間', ...compared('duration')],
    ['轉乘次數', ...plans.map(plan => plan.transfers + ' 次')],
    ['塞車影響', ...compared('traffic')],
    ['行李便利性', ...compared('luggage')],
    ['建議抵達機場', ...plans.map(() => before)]
  ];

  const mapStops = plan => [...new Set([plan.start, ...plan.legs.map(leg => leg.to)])].map(id => locations.get(id));
  const navList = items => '<ul class="early-navigation">' + items.map(place =>
    `<li><strong>${placeName(place)}</strong><div class="links">${navLinks(place)}</div></li>`).join('') + '</ul>';
  const panels = plans.map(plan => `
    <div data-early-panel="${esc(plan.id)}"${plan.id === planData.defaultPlanId ? '' : ' hidden'}>
      <h4>${esc(planLabel(plan))}</h4>
      ${bulletList(plan.reasons)}
      ${schedule([
        [departure, '五人開始體驗汗蒸幕'],
        [plan.leave, '提前回國旅伴離隊'],
        [plan.stationTaxi, '搭計程車前往札嘎其站'],
        [plan.pickup, '取回寄放行李'],
        [plan.departStation, plan.departLabel],
        [plan.arrive, '預計抵達' + destination.nameZh],
        [flight.departure, tentative ? '暫定班機起飛' : '班機起飛']
      ])}
      <h4>札嘎其站至機場交通流程</h4>
      ${route(plan)}
      <p>整體預估約 ${esc(plan.duration)}${plan.durationNote ? '（' + esc(plan.durationNote) + '）' : ''}。</p>
      ${plan.copyDestination ? `<div class="early-destination">
        <strong>${placeName(destination)}</strong>
        <button type="button" class="chip" data-copy-ko="${esc(destination.nameKo)}">複製韓文目的地</button>
      </div>` : ''}
      ${plan.note ? '<p class="notice">' + esc(plan.note) + '</p>' : ''}
      ${table('預估費用', ['項目', '預估費用'], [
        ...[...planData.commonFeeIds, plan.airportFeeId].map(id => [fees[id].label, range(fees[id])]),
        ['合計', range(planTotal(plan, planData))]
      ])}
      <h4>${esc(planLabel(plan))}導航</h4>
      ${navList(mapStops(plan))}
    </div>`).join('');

  return {
    html: `<details class="early-return" id="early-return">
      <summary>
        <span><strong>${esc(planData.title)}</strong><small>${esc(planData.subtitle)}</small></span>
        <span class="early-chevron" aria-hidden="true"></span>
      </summary>
      <div class="early-body">
        <section aria-label="基本資訊">
          <p><time datetime="${esc(planData.date)}">${esc(planData.date.replaceAll('-', '/'))}</time>（${esc(planData.weekday)}） · ${esc(planData.timezoneLabel)}</p>
          <p>白天 ${esc(travelers.daytime)} 位大人 · 提前回國 ${esc(travelers.earlyReturn)} 位大人 · 晚餐 ${esc(travelers.dinner)} 位大人</p>
          <p>${tentative ? '暫定班機' : '班機'} ${esc(flight.departure)} · 建議於 ${before}抵達</p>
          <p>${placeName(destination)}</p>
          ${tentative ? '<p class="notice">' + esc(confirmation.flight) + '</p>' : ''}
        </section>
        <section>
          <h3>早上替代行程</h3>
          ${schedule(morning.schedule.map(row => row.activityId
            ? [activities.get(row.activityId)[row.timeField || 'timeLabel'] + (row.suffix || ''), row.label || activities.get(row.activityId).title]
            : [row.time, row.label]))}
          <h4>早上地鐵搭乘方式</h4>
          ${route(morning)}
          <p>${esc(travelers.daytime)} 人地鐵費用粗估 ${esc(range(morning.fare))}</p>
        </section>
        <section>
          <h3>行李寄放</h3>
          <p>${placeName(locations.get(locker.placeId))} · ${esc(locker.location)}</p>
          <p>特大型置物櫃參考尺寸 ${esc(locker.size)} · 基本費用約 ${esc(range(fees[locker.feeId]))}</p>
          ${bulletList(locker.notes)}
          <div class="links">${references(locker.sources)}</div>
        </section>
        <section>
          <h3>早餐推薦</h3>
          <p class="subtle">${esc(confirmation.restaurants)}</p>
          <div class="restaurant-grid">${breakfast.map(breakfastCard).join('')}</div>
        </section>
        <section>
          <h3>${esc(travelers.daytime)} 位旅伴共同旅遊</h3>
          ${schedule(planData.sharedActivities.map(officialRow))}
        </section>
        <section>
          <h3>機場交通</h3>
          <p class="subtle">${esc(confirmation.transport)}</p>
          <fieldset class="early-options">
            <legend class="early-sr-only">選擇機場交通方案</legend>
            ${plans.map(plan => `<label>
              <input type="radio" name="early-plan" value="${esc(plan.id)}"${plan.id === planData.defaultPlanId ? ' checked' : ''}>
              <span>${esc(planLabel(plan))}<small>${esc(plan.priority)}</small></span>
            </label>`).join('')}
          </fieldset>
          ${panels}
          <div id="early-stop-map" aria-label="所選機場交通方案的地點標記"></div>
          <p class="subtle">${esc(navigation.mapNote)}</p>
        </section>
        <section>
          <h3>兩種機場交通方案比較</h3>
          ${table(planData.comparison.scope, ['比較項目', ...plans.map(planLabel)], compareRows)}
          <p>兩種方案預估總費用差額約 ${esc(range(fareDifference(...plans, fees)))}。${esc(planData.comparison.note)}</p>
        </section>
        <section>
          <h3>其他 ${esc(travelers.dinner)} 位旅伴</h3>
          ${schedule(planData.remainingActivities.map(officialRow))}
          <p>${esc(planData.remainingNote)}</p>
        </section>
        <section>
          <h3>共同旅遊地點導航</h3>
          ${navList(navigation.commonIds.map(id => locations.get(id)))}
        </section>
      </div>
    </details>`,
    bind(details) {
      const mapContainer = details.querySelector('#early-stop-map');
      function updateMap() {
        if (!details.isConnected) return;
        disposeMap();
        const plan = plans.find(item => item.id === details.querySelector('[name="early-plan"]:checked').value);
        for (const panel of details.querySelectorAll('[data-early-panel]')) panel.hidden = panel.dataset.earlyPanel !== plan.id;
        if (details.open) {
          const markers = mapStops(plan).map(place => place.markerId ? locations.get(place.markerId) : place);
          mountStopMap(mapContainer, markers, place => {
            const popup = document.createElement('div');
            popup.innerHTML = '<strong>' + placeName(place) + '</strong><div class="links">' + navLinks(place) + '</div>';
            return popup;
          });
        }
      }
      details.addEventListener('toggle', updateMap);
      details.querySelector('.early-options').addEventListener('change', updateMap);
    }
  };
}
