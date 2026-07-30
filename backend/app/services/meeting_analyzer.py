"""회의록 감정 분석 서비스 - LLM 기반"""
import logging

from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)


async def analyze_meeting(db: AsyncSession, text: str) -> dict:
    """회의록 텍스트를 분석하여 구간별 감정, 요약, 핵심 포인트, 후속 액션 추출"""
    from app.routers.ai import call_llm

    prompt = f"""다음 회의록을 분석하세요.

회의록:
{text[:5000]}

다음 형식으로 분석 결과를 작성하세요:

## 전체 요약
(2-3문장 요약)

## 전체 감정 톤
(긍정/중립/부정 중 하나와 이유)

## 구간별 감정 분석
각 주요 발언이나 단락에 대해:
- [구간]: (내용 요약) → 감정: (긍정/중립/부정), 강도: (1-10)

## 핵심 포인트
1. ...
2. ...

## 후속 액션
1. ...
2. ...

## 협상 가이드
(부정 감정 구간이 있다면 이에 대한 대응 전략 제시)
"""

    content, model = await call_llm(prompt, db)
    return {"content": content, "model": model}
