# AI 스킬 구현 진행 상황

## Phase 0: 스킬 관리 인프라 [완료]
- [x] Skill 모델 + 마이그레이션
- [x] CRUD API (init, toggle, config)
- [x] 관리자 UI (스킬 관리 탭)
- [x] 앱 시작 시 자동 초기화

## Phase 1: 기존 자산 활용 스킬 [완료]
- [x] #10 Market Radar: 경쟁사 뉴스 크롤링 (trafilatura + Google News RSS)
- [x] #2 Sentiment CRM: 티켓 감정 분석 (LLM 기반, 자동 알림)
- [x] #3 Lead Scoring: 이탈 위험 + 리드 점수 (가중치 기반 스코어링)
- [x] #9 Next Best Action: 오늘의 액션 위젯

## Phase 2: 오픈소스 엔진 스킬 [완료]
- [x] #1 Insight Talk: 자연어→SQL 변환 + 실행 + 자연어 답변
- [x] #7 Company Brain: ChromaDB RAG 기반 CRM 지식 검색
- [x] #5 Report Engine: PPT/PDF 자동 생성 (python-pptx, reportlab)
- [x] #8 Fraud Sentry: PyOD IForest 이상행위 탐지

## Phase 4: 고난도 스킬 [완료]
- [x] #6 Meeting Analyzer: 회의록 분석 (감정/요약/핵심/액션아이템/협상가이드)
- [x] #12 Visual Query Builder: @xyflow/react 노드 기반 SQL 빌더
- [x] #11 Digital Twin: LLM 시뮬레이션 (고객 반응/이탈 예측/매출 영향)

## Frontend 통합 [완료]
- [x] 대시보드: 오늘의 액션 위젯, 감정 분포 차트
- [x] 고객 목록: 이탈위험/리드점수 컬럼
- [x] 티켓 목록: 감정 배지 (긍정/중립/부정)
- [x] 시장 인텔리전스: 경쟁사 뉴스 섹션
- [x] 리포트: PPT/PDF 다운로드 버튼
- [x] 관리자: 스킬 관리 탭, 보안 알림 탭
- [x] 사이드바: 쿼리 빌더 메뉴
- [x] GS 브레인: 11개 스킬 동적 로딩
