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
  // Original schematic illustrations for the standalone medical test fixture.
  // No third-party assets, external URLs, or sexual imagery.
  function visualStage(r) {
    if (r.status === 'recovery') return r.recoveryKind === 'loss' ? 'loss-recovery' : 'postpartum';
    if (r.status !== 'prenatal') return 'none';
    const d = r.gestationalDays;
    if (d < 24) return 'implantation';
    if (d < 70) return 'embryo';
    if (d < 98) return 'fetal-early';
    if (d < 196) return 'fetal-middle';
    if (d < 259) return 'fetal-late';
    return 'term';
  }
  const VISUAL_LABELS = {
    none:'비임신', implantation:'초기 착상', embryo:'배아기',
    'fetal-early':'태아기 · 초기', 'fetal-middle':'태아기 · 중기',
    'fetal-late':'태아기 · 후기', term:'만삭', postpartum:'산후 회복',
    'loss-recovery':'임신 손실 후 회복'
  };
  function diagram(r) {
    const key = visualStage(r);
    const pregnant = r.status === 'prenatal';
    const sizes = {none:0.64,implantation:0.65,embryo:0.72,'fetal-early':0.82,'fetal-middle':1.03,'fetal-late':1.18,term:1.30,postpartum:0.85,'loss-recovery':0.72};
    const size = key === 'postpartum' ? 0.64 + 0.21 * Math.max(0, 1 - r.recoveryDays / RECOVERY) : sizes[key];
    // Shapes intentionally illustrate stages rather than clinically accurate anatomy.
    const inner = pregnant ? (key === 'implantation'
      ? '<circle cx="-20" cy="-17" r="3.5" fill="#f0d5ad" stroke="#fff0d0"/><path d="M-20 -17 L-35 -30" stroke="#a9bed0" stroke-width="1.2"/>'
      : '<ellipse cx="0" cy="-4" rx="31" ry="38" fill="#537b8b" fill-opacity=".30" stroke="#91b3c2" stroke-width="1.2"/>' +
        (key === 'embryo'
          ? '<path d="M4 -7 C-7 -19 -17 -5 -9 4 C-5 12 8 12 12 4" fill="none" stroke="#efd6b7" stroke-width="6" stroke-linecap="round"/>'
          : (r.fetalCount === 2
            ? fetalSymbol(-13, -4, 0.49) + fetalSymbol(13, 1, 0.49)
            : fetalSymbol(0, -4, ({'fetal-early':0.52,'fetal-middle':0.80,'fetal-late':0.94,term:1})[key] || 0.65))))
      : '';
    function fetalSymbol(x,y,k) {
      return '<g transform="translate('+x+' '+y+') scale('+k+')"><circle cx="-6" cy="-17" r="10" fill="#e8c5a9" stroke="#f6dfc7"/><path d="M-12 -5 Q-26 9 -8 22 Q7 29 13 15 Q19 3 2 -6Z" fill="#d8b295" stroke="#f6dfc7" stroke-width="1.3"/><path d="M-7 2 Q3 13 10 4 M-4 20 Q13 33 16 18" fill="none" stroke="#f2d5bc" stroke-width="5" stroke-linecap="round"/></g>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 220" role="img" aria-label="'+VISUAL_LABELS[key]+' 의료 개념도" style="display:block;width:100%;height:auto;max-height:270px">' +
      '<rect x="1" y="1" width="258" height="218" rx="12" fill="#111b24" stroke="#354b5a"/>' +
      '<g transform="translate(130 101) scale('+size+')">' +
      '<path d="M-38 -39 Q-70 -61 -77 -24 M38 -39 Q70 -61 77 -24" fill="none" stroke="#b7858e" stroke-width="6" stroke-linecap="round"/>' +
      '<ellipse cx="-73" cy="-15" rx="11" ry="7" fill="#b7858e" stroke="#d9aeb2"/><ellipse cx="73" cy="-15" rx="11" ry="7" fill="#b7858e" stroke="#d9aeb2"/>' +
      '<path d="M0 -56 C-36 -62 -49 -40 -46 -11 C-43 18 -21 39 -9 51 L-7 65 L7 65 L9 51 C21 39 43 18 46 -11 C49 -40 36 -62 0 -56Z" fill="#875966" stroke="#d9aeb2" stroke-width="2"/>' +
      '<path d="M0 -45 C-27 -50 -37 -31 -35 -10 C-32 12 -13 33 0 46 C13 33 32 12 35 -10 C37 -31 27 -50 0 -45Z" fill="#433747" stroke="#c18e9b" stroke-width="1.3"/>'+inner+'</g>' +
      '<text x="130" y="208" text-anchor="middle" fill="#aec3cf" font-size="11" font-family="sans-serif">MEDICAL SCHEMATIC · NOT TO SCALE</text></svg>';
  }
  // Locally imported user-provided developmental stage illustrations.
  const ATLAS_KEY = 'rp-local-prenatal-atlas-v1';
  function atlasIndex(stage) {
    return ({none:0,implantation:1,embryo:2,'fetal-early':3,'fetal-middle':3,'fetal-late':3,term:3})[stage] ?? null;
  }
  function readAtlas(api) {
    try {
      const a = api.storage.get(ATLAS_KEY);
      return typeof a === 'string' && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(a) && a.length < 1000000 ? a : null;
    } catch (_) { return null; }
  }
  async function importAtlas(file, api) {
    if (!file || file.size > 5000000) throw Error('5 MB 이하 이미지 파일을 선택하세요.');
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((resolve,reject) => {
        img.onload = resolve;
        img.onerror = () => reject(Error('이미지를 읽을 수 없습니다.'));
        img.src = url;
      });
      const w = img.naturalWidth, h = img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = 944; canvas.height = 236;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw Error('이미지 처리 기능을 사용할 수 없습니다.');
      if (Math.abs(w/h - 4) < 0.03) {
        ctx.drawImage(img,0,0,w,h,0,0,944,236);
      } else if (Math.abs(w/h - 1716/2048) < 0.01) {
        const boxes = [[37,137,191,291],[393,619,547,773],[572,619,726,773],[750,619,904,773]];
        for (const [i,b] of boxes.entries()) {
          ctx.drawImage(img,b[0]*w/1120,b[1]*h/1336,(b[2]-b[0])*w/1120,(b[3]-b[1])*h/1336,i*236,0,236,236);
        }
      } else throw Error('원본 배열 이미지 또는 4:1 잘라낸 아틀라스를 선택하세요.');
      const data = canvas.toDataURL('image/webp',0.92);
      if (data.length >= 1000000) throw Error('저장 가능한 이미지 크기를 초과했습니다.');
      api.storage.set(ATLAS_KEY,data);
      if (!readAtlas(api)) throw Error('브라우저 설정에 이미지 저장 실패.');
    } finally { URL.revokeObjectURL(url); }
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
    id: ID, name: '임신 건강 시스템 (시험판)', version: '0.3.1', api: 1,
    defaultEnabled: false,
    description: '독립 산전 건강 상태, 단계별 의료 개념도 및 게임 시간 동기화. 실제 관계 행동과 연결하지 않습니다.',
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
          el.style.cssText += ';font-family:system-ui,sans-serif;';
          const heading = append('h2', '생식 건강 상태');
          heading.style.cssText = 'margin:0 0 4px;color:inherit;';
          append('p', 'v0.3.1 · 게임 ' + state.time.day + '일차 · 시험용 시나리오');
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
          info.style.cssText = 'padding:16px;margin-top:12px;border:1px solid #354b5a;border-radius:12px;background:#17232e;color:#e8eff2;';
          el.appendChild(info);
          const refresh = () => {
            info.replaceChildren();
            const latest = ctx.getState();
            const d = load(api, latest);
            if (!d) return;
            synchronize(d, latest);
            const r = select.value === SAMPLE ? d.sample : d.adults[select.value] || empty();
            const stage = visualStage(r);
            const overview = append('div', '', info);
            overview.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:16px;align-items:center;';
            const art = append('div', '', overview);
            art.setAttribute('data-rp-stage', stage);
            const atlas = readAtlas(api);
            const index = atlasIndex(stage);
            if (atlas && index !== null) {
              const frame = append('div', '', art);
              frame.setAttribute('role','img');
              frame.setAttribute('aria-label',VISUAL_LABELS[stage]+' 단계 참고 그림');
              frame.style.cssText = 'width:100%;max-width:270px;aspect-ratio:1;border-radius:8px;background-repeat:no-repeat;background-size:400% 100%;background-position:'+ (index*100/3) +'% center;';
              frame.style.backgroundImage = 'url("'+atlas+'")';
              append('small','사용자 제공 이미지 · 발달 단계 참고 그림 (의학적 축척 아님)',art);
            } else {
              art.innerHTML = diagram(r);
              append('small',index === null ? '회복 단계 기본 개념도 (원본에 대응 그림 없음)' : '기본 개념도 · 아래에서 사용자 이미지를 불러오세요.',art);
            }
            const meta = append('div', '', overview);
            const h = append('h3', status(r), meta);
            h.style.cssText = 'margin:0 0 8px;color:#b7d8e3;';
            append('p', detail(r), meta);
            append('p', '표시 단계: ' + VISUAL_LABELS[stage], meta);
            if (r.status === 'prenatal' || r.status === 'recovery') {
              const max = r.status === 'prenatal' ? 280 : (r.recoveryKind === 'loss' ? 14 : RECOVERY);
              const current = r.status === 'prenatal' ? r.gestationalDays : r.recoveryDays;
              const progress = document.createElement('progress');
              progress.max = max;
              progress.value = Math.max(0, Math.min(max, current));
              progress.style.cssText = 'width:100%;height:14px;accent-color:#8dbcc7;';
              progress.setAttribute('aria-label', r.status === 'prenatal' ? '40주 기준 임신 진행도' : '회복 진행도');
              meta.appendChild(progress);
              append('small', Math.round(progress.value/max*100) + '% · ' + (r.status === 'prenatal' ? '40주 기준' : '시험 회복 기간 기준'), meta);
            }
            const hr = document.createElement('hr');
            hr.style.cssText = 'border:0;border-top:1px solid #354b5a;margin:16px 0;';
            info.appendChild(hr);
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
          const selected = api.storage && api.storage.get('rp-selected-record');
          if (choices.some(([id]) => id === selected)) select.value = selected;
          const onSelect = () => {
            if (api.storage) api.storage.set('rp-selected-record', select.value);
            refresh();
          };
          select.addEventListener('change', onSelect);
          refresh();
          const b = append('button', '새로 읽기');
          b.addEventListener('click', refresh);
          const assetBox = append('div','',el);
          assetBox.style.cssText = 'margin-top:14px;padding:12px;border:1px solid #65535b;border-radius:8px;';
          append('h4','단계 이미지 가져오기',assetBox);
          append('p','WAYWARD 원본 배열 이미지 또는 잘라낸 4:1 아틀라스를 한 번 선택하세요. 이미지는 브라우저에만 저장됩니다.',assetBox);
          const picker = document.createElement('input');
          picker.type='file'; picker.accept='image/webp,image/png,image/jpeg';
          assetBox.appendChild(picker);
          const assetStatus = append('p',readAtlas(api)?'사용자 이미지 저장됨':'사용자 이미지 미등록',assetBox);
          const clear = append('button','기본 개념도로 복귀',assetBox);
          let closed = false;
          const onImport = async () => {
            if (!picker.files?.length) return;
            picker.disabled=true;
            try {
              await importAtlas(picker.files[0],api);
              if (!closed) { assetStatus.textContent='사용자 이미지 적용 완료'; refresh(); }
            } catch (e) {
              if (!closed) assetStatus.textContent='이미지 가져오기 실패: '+String(e.message || e);
            } finally { if (!closed) {picker.disabled=false;picker.value='';} }
          };
          const onClear = () => {
            try { api.storage.set(ATLAS_KEY,null); assetStatus.textContent='기본 개념도 사용 중'; refresh(); }
            catch (e) { assetStatus.textContent='설정 변경 실패: '+String(e.message||e); }
          };
          picker.addEventListener('change',onImport);
          clear.addEventListener('click',onClear);
          append('p', '독립 의료 시험 시나리오입니다. 실제 NPC 임신 또는 관계 행동과는 연결되지 않습니다.');
          return () => { closed=true; select.removeEventListener('change', onSelect); b.removeEventListener('click', refresh);picker.removeEventListener('change',onImport);clear.removeEventListener('click',onClear); };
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
      api.ui.toast('임신 건강 시스템 시험판 v0.3.1');
    }
  });
})();
