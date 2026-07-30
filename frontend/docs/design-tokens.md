# GlobalSoft CRM Design System

## Theme System

3개 테마 지원, CSS 변수 기반 전환:

| 테마 ID | 이름 | 설명 |
|---------|------|------|
| `jiwon-2` | 지원이 | 밝은 아이스 블루 프리미엄 (기본값) |
| `jiwon-3` | 지원삼 | 세련된 다크 프리미엄 (지원이 반전) |
| `jiwon-1` | 지원일 | 클래식 엔터프라이즈 |

## Color Tokens

모든 색상은 CSS 변수 참조: `var(--color-*)`.

### Surfaces
- `--color-app-bg`: 전체 페이지 배경
- `--color-shell-bg`: 셸/사이드바 배경
- `--color-surface`: 카드/패널 기본 배경
- `--color-surface-elevated`: 떠있는 패널
- `--color-surface-nested`: 중첩 패널
- `--color-surface-interactive`: 인터랙티브 필드 배경
- `--color-surface-hover`: 호버 상태 배경
- `--color-surface-selected`: 선택 상태 배경
- `--color-surface-glass`: 글래스모피즘 배경

### Borders
- `--color-border-base`: 기본 경계선
- `--color-border-soft`: 부드러운 경계선 (분리선)
- `--color-border-active`: 활성/포커스 경계선
- `--color-border-card`: 카드 경계선

### Text
- `--color-text-primary`: 주 텍스트 (#1a2332)
- `--color-text-secondary`: 보조 텍스트 (#4a5568)
- `--color-text-tertiary`: 세번째 단계 (#8896a8)
- `--color-text-muted`: 비활성 텍스트 (#b0bac6)

### Primary Action
- `--color-primary`: 주 액션 색상 (#2563eb)
- `--color-primary-hover`: 호버
- `--color-primary-active`: 액티브
- `--color-primary-light`: 라이트 배경
- `--color-primary-subtle`: 미묘한 배경
- `--color-primary-ring`: 포커스 링

## Typography

| 용도 | 크기 | 무게 | 간격 |
|------|------|------|------|
| 페이지 제목 | 20px (`text-xl`) | bold | tight |
| 섹션 제목 | 15px | semibold | -0.01em |
| 카드 제목 | 14px | semibold | -0.01em |
| 본문 | 13px | normal | normal |
| 라벨 | 12px | semibold | - |
| 캡션 | 11px | medium | widest (uppercase) |
| 도움 텍스트 | 11px | normal | - |
| 메타/출처 | 10px | normal | - |
| 숫자/KPI | 24px | bold | tight + tabular-nums |

## Spacing

| 토큰 | 값 | 용도 |
|------|-----|------|
| 페이지 패딩 | 20-24px | main padding |
| 섹션 간격 | 20-24px | space-y-5/6 |
| 카드 패딩 | 20-24px | px-6 py-5 |
| 카드 헤더 | 16-20px | px-6 py-4 |
| 폼 필드 스택 | 16-20px | space-y-4/5 |
| 인라인 간격 | 4-8px | gap-1~2 |

## Radius

| 토큰 | 값 | 용도 |
|------|-----|------|
| `--radius-sm` | 6px | 작은 칩, 태그 |
| `--radius-md` | 8px | 버튼, 입력, 드롭다운 |
| `--radius-lg` | 12px | 드롭다운 패널, 모달 |
| `--radius-xl` | 16px | 카드, 주요 패널 |
| `--radius-2xl` | 20px | 로그인 패널 |
| `--radius-full` | 9999px | 아바타, 배지 |

## Depth (Shadow)

| 토큰 | 용도 |
|------|------|
| `--shadow-xs` | 미세한 elevation |
| `--shadow-sm/card` | 카드 기본 |
| `--shadow-md/card-hover` | 카드 호버 |
| `--shadow-lg` | 떠있는 패널 |
| `--shadow-xl` | 모달 |
| `--shadow-float` | 드롭다운 |
| `--shadow-glass` | 글래스 표면 |

## Anti-Template Rules

1. 모든 색상은 CSS 변수 사용 — 하드코딩 금지
2. `dark:` Tailwind prefix 사용하지 않음 — CSS 변수가 자동 처리
3. 글래스모피즘은 로그인/히어로 표면에만 사용
4. 그라데이션은 primary 액션과 시그니처 라이트 아크에만 사용
5. 모든 카드 동일 크기 금지 — 계층적 크기 차등
6. 장식 요소는 컴포지션 목적 없으면 제거
