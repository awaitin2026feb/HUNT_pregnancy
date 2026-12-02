/// <reference path="../hunt-mod.d.ts" />
// HUNT API 1: standalone, non-sexual prenatal health prototype.
// No game relationship actions are used to initiate pregnancy.
(() => {
  'use strict';
  const VERSION = 1;
  const ID = 'realistic-pregnancy';
  const SAMPLE = 'prenatal-test-fixture';
  const RECOVERY = 42;
  const DAY_MINUTES = 1440;
  function empty() {
    return { status: 'none', gestationalDays: 0, recoveryDays: 0,
      births: 0, stateCareRegistrations: 0, history: [] };
  }
  function load(api, state) {
    const raw = api.save.get(state);
    if (raw && raw.schemaVersion !== VERSION) return null;
    return raw ? JSON.parse(JSON.stringify(raw)) :
      { schemaVersion: VERSION, adults: {}, sample: empty(), elapsedMinutes: 0 };
  }
  function synchronize(data, state) {
    for (const [id, ch] of Object.entries(state.cast || {})) {
      if (ch && typeof ch.age === 'number' && ch.age >= 20 &&
          !Object.prototype.hasOwnProperty.call(data.adults, id)) {
        Object.defineProperty(data.adults, id, {value: empty(), writable: true, enumerable: true, configurable: true});
      }
    }
  }
  function record(r, text) {
    r.history = [text, ...r.history].slice(0, 20);
  }
  function advance(r, days) {
    let left = days;
    while (left > 0) {
      if (r.status === 'prenatal') {
        const step = Math.min(left, Math.max(0, 280 - r.gestationalDays));
        r.gestationalDays += step;
        left -= step;
        if (r.gestationalDays >= 280) {
          r.status = 'recovery';
          r.recoveryDays = 0;
          r.births += 1;
          r.stateCareRegistrations += 1;
          record(r, '출산 완료 · 동의에 따른 국가 양육 지원 등록 (시험 데이터)');
        }
      } else if (r.status === 'recovery') {
        const step = Math.min(left, Math.max(0, RECOVERY - r.recoveryDays));
        r.recoveryDays += step;
        left -= step;
        if (r.recoveryDays >= RECOVERY) {
          r.status = 'none';
          r.gestationalDays = 0;
          record(r, '산후 회복 기간 완료 (시험 모델)');
        }
      } else { break; }
    }
  }
  function timeValue(s) {
    if (!s.time || !Number.isFinite(s.time.day) || !Number.isFinite(s.time.minute)) return null;
    return s.time.day * DAY_MINUTES + s.time.minute;
  }
  function update(api, state, change) {
    const data = load(api, state);
    if (!data) return state;
    synchronize(data, state);
    change(data);
    return api.save.set(state, data);
  }
  function status(r) {
    return ({none: '비임신', prenatal: '임신 중', recovery: '산후 회복'})[r.status] || '알 수 없음';
  }
  function detail(r) {
    if (r.status === 'prenatal') {
      const d = r.gestationalDays;
      return Math.floor(d / 7) + '주 ' + (d % 7) + '일 · 예정일까지 ' + Math.max(0, 280 - d) + '일';
    }
    if (r.status === 'recovery') return '산후 ' + r.recoveryDays + '일 / ' + RECOVERY + '일';
    return '진행 중인 임신 없음';
  }
  Hunt.registerMod({
    id: ID, name: '임신 건강 시스템 (시험판)', version: '0.1.0', api: 1,
    defaultEnabled: false,
    description: '독립적인 산전 건강 상태, 게임 날짜 동기화 및 저장 테스트. 실제 관계 행동과 연결하지 않습니다.',
    setup(api) {
      api.afterAction(({prev, next}) => {
        const old = timeValue(prev), now = timeValue(next);
        return update(api, next, data => {
          // Backward calendar changes (season/reset/load) are not counted.
          if (old === null || now === null || now <= old) return;
          const days = next.time.day - prev.time.day;
          data.elapsedMinutes += now - old;
          if (days > 0) advance(data.sample, days);
        });
      });
      api.ui.addPanel({
        id: 'prenatal-status', title: '건강 상태 · 시험판', wide: true,
        render(el, ctx) {
          const state = ctx.getState();
          const data = load(api, state);
          el.replaceChildren();
          const append = (tag, value, parent = el) => {
            const node = document.createElement(tag);
            node.textContent = value;
            parent.appendChild(node);
            return node;
          };
          if (!data) { append('p', '지원되지 않는 세이브 버전입니다.'); return; }
          synchronize(data, state);
          append('h2', '산전 건강 상태');
          append('p', 'v0.1.0 · 게임 ' + state.time.day + '일차 · 시험용 시나리오');
          const select = document.createElement('select');
          select.style.width = '100%';
          el.appendChild(select);
          const choices = [[SAMPLE, '독립 시험 시나리오']];
          for (const [id, ch] of Object.entries(state.cast || {})) {
            if (ch && typeof ch.age === 'number' && ch.age >= 20) choices.push([id, ch.name]);
          }
          for (const [id, name] of choices) {
            const o = document.createElement('option');
            o.value = id; o.textContent = name; select.appendChild(o);
          }
          const info = document.createElement('div');
          info.style.cssText = 'padding:16px;margin-top:12px;border:1px solid #65535b;border-radius:10px;';
          el.appendChild(info);
          const refresh = () => {
            info.replaceChildren();
            const latest = ctx.getState();
            const d = load(api, latest);
            if (!d) return;
            synchronize(d, latest);
            const r = select.value === SAMPLE ? d.sample : d.adults[select.value] || empty();
            append('h3', status(r), info);
            append('p', detail(r), info);
            append('p', '출산 기록: ' + r.births + ' / 국가 양육 지원 등록: ' + r.stateCareRegistrations, info);
            append('p', '누적 게임 경과 시간: ' + Math.floor(d.elapsedMinutes / 60) + '시간', info);
            append('h4', '최근 기록', info);
            const list = append('ul', '', info);
            for (const h of r.history) append('li', h, list);
            if (!r.history.length) append('li', '기록 없음', list);
          };
          select.addEventListener('change', refresh);
          refresh();
          const b = append('button', '새로 읽기');
          b.addEventListener('click', refresh);
          append('p', '자궁 이미지 및 실제 캐릭터의 임신 이벤트는 이 시험판에 포함되지 않습니다.');
        }
      });
      api.ui.addButton({id:'prenatal-status',label:'건강 상태',panel:'prenatal-status'});
      api.ui.addCheat({id:'prenatal-fixture-start',label:'[RP] 시험 임신 시작',
        note:'실제 NPC가 아닌 독립 시험 기록을 임신 4주 상태로 초기화합니다.',
        run(state) { return update(api,state,d => {
          d.sample = {...empty(), status:'prenatal', gestationalDays:28};
          record(d.sample, '산전 건강 시험 시나리오 시작 (4주)');
        }); }
      });
      for (const n of [7, 252, 42]) {
        api.ui.addCheat({id:'prenatal-fixture-'+n,label:'[RP] 시험 '+n+'일 진행',
          note:'독립 시험 기록만 진행하며 실제 게임 날짜는 변경하지 않습니다.',
          run(state) { return update(api,state,d => advance(d.sample,n)); }
        });
      }
      api.ui.addCheat({id:'prenatal-fixture-reset',label:'[RP] 시험 초기화',
        run(state) { return update(api,state,d => {d.sample=empty();}); }
      });
      api.ui.toast('임신 건강 시스템 시험판 v0.1.0');
    }
  });
})();
