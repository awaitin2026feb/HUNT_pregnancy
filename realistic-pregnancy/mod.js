/// <reference path="../hunt-mod.d.ts" />
// HUNT API 1: standalone, non-sexual prenatal health prototype.
// No game relationship actions are used to initiate pregnancy.
(() => {
  'use strict';
  const VERSION = 2;
  const ID = 'realistic-pregnancy';
  const SAMPLE = 'prenatal-test-fixture';
  const RECOVERY = 42;
  const DAY_MINUTES = 1440;
  function empty() {
    return { status: 'none', gestationalDays: 0, recoveryDays: 0,
      births: 0, stateCareRegistrations: 0, losses: 0, fetalCount: 0,
      deliveryDay: 280, plannedLossDay: null, testResult: 'not-tested', clinicalConfirmed: false,
      careConsent: false, recoveryKind: null, history: [] };
  }
  function load(api, state) {
    const raw = api.save.get(state);
    if (raw && raw.schemaVersion !== 1 && raw.schemaVersion !== VERSION) return null;
    if (!raw) return { schemaVersion: VERSION, adults: {}, sample: empty(), elapsedMinutes: 0 };
    const d = JSON.parse(JSON.stringify(raw));
    if (d.schemaVersion === 1) {
      const migrate = r => ({
        ...empty(), ...r,
        fetalCount: r.status === 'prenatal' ? 1 : 0,
        careConsent: r.status === 'prenatal',
        recoveryKind: r.status === 'recovery' ? 'birth' : null
      });
      d.sample = migrate(d.sample || empty());
      for (const id of Object.keys(d.adults || {})) d.adults[id] = migrate(d.adults[id]);
      d.schemaVersion = VERSION;
    }
    return d;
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
  // Deterministic clinical teaching fixtures; dates are illustrative, not predictions.
  const MILESTONES = [
    [20, '착상 가능 시기 (모형)'],
    [24, '착상 진행 구간 종료 (모형)'],
    [28, '임신 4주: 초기 검사 가능 시기'],
    [42, '임신 6주: 초기 의료 평가 시기'],
    [70, '임신 10주: 태아 발달 단계'],
    [98, '임신 중기 시작'],
    [140, '임신 20주: 태아 구조 평가 시기'],
    [196, '임신 후기 시작'],
    [259, '37주: 초기 만삭 구간'],
    [273, '39주: 완전 만삭 구간'],
    [280, '40주: 기준 출산 예정일'],
    [287, '41주: 후기 만삭 구간']
  ];
  const SCENARIOS = {
    early: {day:20, count:1, delivery:280, consent:true},
    standard: {day:28, count:1, delivery:280, consent:true},
    twins: {day:28, count:2, delivery:259, consent:true},
    loss: {day:28, count:1, delivery:280, loss:56, consent:false},
    earlyTerm: {day:28, count:1, delivery:273, consent:true},
    lateTerm: {day:28, count:1, delivery:287, consent:true},
    privateCare: {day:28, count:1, delivery:280, consent:false}
  };
  function begin(key) {
    const x = SCENARIOS[key];
    const r = {...empty(), status:'prenatal', gestationalDays:x.day,
      fetalCount:x.count, deliveryDay:x.delivery, plannedLossDay:x.loss ?? null,
      careConsent:x.consent};
    record(r, '독립 의료 시험 시나리오 시작: ' + key);
    return r;
  }
  function advance(r, days) {
    let left = Math.max(0, Math.trunc(days));
    while (left > 0) {
      if (r.status === 'prenatal') {
        const end = r.plannedLossDay === null ? r.deliveryDay : Math.min(r.deliveryDay, r.plannedLossDay);
        const old = r.gestationalDays;
        const step = Math.min(left, Math.max(0, end - old));
        r.gestationalDays += step;
        left -= step;
        for (const [day, label] of MILESTONES) {
          if (old < day && day <= r.gestationalDays) record(r, label);
        }
        if (r.gestationalDays >= end) {
          r.status = 'recovery';
          r.recoveryDays = 0;
          if (r.plannedLossDay !== null && end === r.plannedLossDay) {
            r.recoveryKind = 'loss';
            r.losses += 1;
            record(r, '임신 손실 시나리오 · 의료적 추적 및 회복');
          } else {
            r.recoveryKind = 'birth';
            r.births += 1;
            if (r.careConsent) r.stateCareRegistrations += r.fetalCount;
            record(r, '출산 완료' + (r.careConsent ? ' · 동의에 따른 국가 양육 지원 등록 ' + r.fetalCount + '명 (시험)' : ' · 국가 양육 등록 없음'));
          }
          r.fetalCount = 0;
          r.testResult = 'not-tested';
          r.clinicalConfirmed = false;
        }
      } else if (r.status === 'recovery') {
        const duration = r.recoveryKind === 'loss' ? 14 : RECOVERY;
        const step = Math.min(left, Math.max(0, duration - r.recoveryDays));
        r.recoveryDays += step;
        left -= step;
        if (r.recoveryDays >= duration) {
          r.status = 'none';
          r.gestationalDays = 0;
          r.recoveryKind = null;
          record(r, '시험 모델의 회복 구간 종료');
        }
      } else { break; }
    }
  }
  function test(r) {
    if (r.status !== 'prenatal') { record(r, '진행 중인 시험 임신 없음: 검사 미실행'); return; }
    r.testResult = r.gestationalDays >= 28 ? 'positive' : 'inconclusive';
    record(r, r.testResult === 'positive' ? '시험 임신 검사: 양성' : '시험 임신 검사: 너무 이른 시점, 결과 불확실');
  }
  function confirm(r) {
    if (r.status === 'prenatal' && r.gestationalDays >= 42 && r.testResult === 'positive') {
      r.clinicalConfirmed = true;
      record(r, '의료 확인 시나리오 완료');
    } else record(r, '의료 확인 조건 미충족 (시험 규칙)');
  }
  function development(r) {
    if (r.status !== 'prenatal') return '해당 없음';
    const d = r.gestationalDays;
    if (d < 24) return '초기 착상 구간 (예시)';
    if (d < 70) return '배아기';
    if (d < 98) return '태아기 · 제1삼분기';
    if (d < 196) return '태아기 · 제2삼분기';
    if (d < 259) return '태아기 · 제3삼분기';
    if (d < 273) return '초기 만삭';
    if (d < 287) return '완전 만삭';
    if (d < 294) return '후기 만삭';
    return '과숙 임신';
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
    return ({none: '비임신', prenatal: '임신 중', recovery: r.recoveryKind === 'loss' ? '임신 손실 후 회복' : '산후 회복'})[r.status] || '알 수 없음';
  }
  function detail(r) {
    if (r.status === 'prenatal') {
      const d = r.gestationalDays;
      return Math.floor(d / 7) + '주 ' + (d % 7) + '일 · 예정일까지 ' + Math.max(0, 280 - d) + '일';
    }
    if (r.status === 'recovery') return '회복 ' + r.recoveryDays + '일 / ' + (r.recoveryKind === 'loss' ? 14 : RECOVERY) + '일 (시험 구간)';
    return '진행 중인 임신 없음';
  }
  Hunt.registerMod({
    id: ID, name: '임신 건강 시스템 (시험판)', version: '0.2.0', api: 1,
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
          append('p', 'v0.2.0 · 게임 ' + state.time.day + '일차 · 시험용 시나리오');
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
            append('p', '발달 단계: ' + development(r), info);
            if (r.status === 'prenatal') {
              append('p', '수정 후 추정 발달 일수: ' + Math.max(0, r.gestationalDays - 14) + '일', info);
              append('p', '태아/배아 수 (시험 설정): ' + r.fetalCount, info);
              append('p', '검사: ' + ({'not-tested':'미실시',inconclusive:'불확실',positive:'양성'}[r.testResult] || '미실시'), info);
              append('p', '의료 확인: ' + (r.clinicalConfirmed ? '완료' : '미확인'), info);
              append('p', '국가 양육 지원 동의 (시험 설정): ' + (r.careConsent ? '예' : '아니오'), info);
            }
            append('p', '임신 손실 기록: ' + r.losses, info);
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
          d.sample = begin('standard');
        }); }
      });
      for (const [key,label] of Object.entries({early:'초기 착상',twins:'쌍태아',loss:'임신 손실',earlyTerm:'39주 출산',lateTerm:'41주 출산',privateCare:'국가 양육 미등록'})) {
        api.ui.addCheat({id:'prenatal-scenario-'+key,label:'[RP] '+label+' 시험',
          note:'독립 의료 시나리오 초기화. 실제 NPC에는 영향을 주지 않습니다.',
          run(state) { return update(api,state,d => {d.sample=begin(key);}); }
        });
      }
      api.ui.addCheat({id:'prenatal-test',label:'[RP] 임신 검사 시험',
        run(state) { return update(api,state,d => test(d.sample)); }});
      api.ui.addCheat({id:'prenatal-confirm',label:'[RP] 의료 확인 시험',
        run(state) { return update(api,state,d => confirm(d.sample)); }});
      for (const n of [1, 7, 14, 28, 245, 252, 259, 42]) {
        api.ui.addCheat({id:'prenatal-fixture-'+n,label:'[RP] 시험 '+n+'일 진행',
          note:'독립 시험 기록만 진행하며 실제 게임 날짜는 변경하지 않습니다.',
          run(state) { return update(api,state,d => advance(d.sample,n)); }
        });
      }
      api.ui.addCheat({id:'prenatal-fixture-reset',label:'[RP] 시험 초기화',
        run(state) { return update(api,state,d => {d.sample=empty();}); }
      });
      api.ui.toast('임신 건강 시스템 시험판 v0.2.0');
    }
  });
})();
