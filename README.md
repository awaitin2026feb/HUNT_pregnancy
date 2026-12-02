# HUNT Pregnancy — v0.2.0

HUNT v0.3.2 / Mod API 1용 독립 산전 건강 시뮬레이션 시험판입니다.

## 설치 및 업데이트

1. GitHub Code → Download ZIP.
2. HUNT 종료 후 save 폴더와 기존 모드 폴더를 백업합니다.
3. ZIP 내부 realistic-pregnancy 폴더를 Hunt.exe 옆 mods 폴더에 복사하고 기존 mod.js를 교체합니다.
4. 최종 경로: Hunt-0.3.2/mods/realistic-pregnancy/mod.js
5. Hunt.exe를 다시 실행합니다. [모드] 창에서 활성화 여부를 확인합니다.
6. [건강 상태] 패널의 v0.2.0 표시를 확인합니다.

기존 v0.1.0 세이브는 다음 모드 상태 저장 시 schemaVersion 2로 마이그레이션됩니다.
백업 없이 이전 버전으로 되돌리지 마세요.

## 기능

- 독립 시험 기록에 대한 임신 주수 및 수정 후 추정 발달 일수
- 초기 착상, 배아기, 태아기 및 삼분기
- 검사 및 의료 확인을 별도 상태로 관리
- 단태/쌍태, 임신 손실, 출산 시점 차이의 고정 시험 시나리오
- 산후/임신 손실 후 회복, 동의에 따른 국가 양육 지원 등록 기록
- v0.1.0 세이브 호환
- 성인 NPC별 빈 데이터 슬롯 (실제 NPC 임신 이벤트와 연결하지 않음)

## 개발 및 검증 상태

| 버전 | 내용 | 상태 |
|---|---|---|
| v0.1.0 | 기초 엔진, 저장, UI, 시간, 독립 시험 상태 | 사용자 인게임 테스트 12/12 통과 |
| v0.2.0 | 의료 상태 모델, 시나리오, 마이그레이션 | 코드 모의 API 테스트 10/10 통과; 인게임 미검증 |
| v0.3.0 | 의료 정보 시각화 UI | 미착수 |

고정 날짜는 시뮬레이션 시험용 값입니다. 검사 결과, 회복 기간, 출산일은 개인의 실제 의료 예측이 아닙니다.
실제 관계 행동 연동, 성적 이미지, 임신 발생 확률 모델은 포함하지 않습니다.
월경 주기 및 개인별 생리 변수, 몬테카를로 검증, 육아 경제 시뮬레이션은 구현 범위에서 제외합니다.
시즌 전환 및 다른 모드 호환은 미검증입니다.

## 의료 참고 자료

- [MedlinePlus: Fetal development](https://medlineplus.gov/ency/article/002398.htm)
- [NHS: Week 4](https://www.nhs.uk/best-start-in-life/pregnancy/week-by-week-guide-to-pregnancy/1st-trimester/week-4/)
- [NHS: Pregnancy test](https://www.nhs.uk/pregnancy/trying-for-a-baby/doing-a-pregnancy-test/)
- [ACOG: Pregnancy terminology](https://www.acog.org/clinical/clinical-guidance/committee-opinion/articles/2013/11/definition-of-term-pregnancy)

테스트 절차는 TESTING.md를 참조하세요.
