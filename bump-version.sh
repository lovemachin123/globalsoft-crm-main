#!/bin/bash
# GlobalSoft CRM 버전 자동 증가 스크립트
# 사용법: ./bump-version.sh "변경 설명"

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
VERSION_FILE="$SCRIPT_DIR/version.json"
VERSION_MD="$SCRIPT_DIR/VERSION.md"
DESC="${1:-업데이트}"
TODAY=$(date +%Y-%m-%d)

# 현재 버전 읽기
CURRENT=$(python3 -c "import json; print(json.load(open('$VERSION_FILE'))['version'])")
NEW_VER=$((CURRENT + 1))

# version.json 업데이트
python3 -c "
import json
data = {'version': $NEW_VER, 'date': '$TODAY', 'label': 'v$NEW_VER'}
with open('$VERSION_FILE', 'w') as f:
    json.dump(data, f, indent=2, ensure_ascii=False)
    f.write('\n')
"

# VERSION.md 업데이트
python3 -c "
lines = open('$VERSION_MD', encoding='utf-8').readlines()
for i, line in enumerate(lines):
    if line.startswith('**현재 버전**'):
        lines[i] = '**현재 버전**: v$NEW_VER\n'
    elif line.startswith('**최종 수정일**'):
        lines[i] = '**최종 수정일**: $TODAY\n'
    elif line.strip() == '| 버전 | 날짜 | 설명 |':
        # 다음 구분선 다음에 새 항목 삽입
        lines.insert(i+2, '| v$NEW_VER | $TODAY | $DESC |\n')
        break
with open('$VERSION_MD', 'w', encoding='utf-8') as f:
    f.writelines(lines)
"

echo "버전 업데이트: v${CURRENT} → v${NEW_VER} ($TODAY)"
