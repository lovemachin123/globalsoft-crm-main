"""감정 분석 서비스 - LLM 기반"""
import logging
import re
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)


async def analyze_sentiment(text: str, db: AsyncSession = None) -> dict:
    """LLM으로 텍스트 감정 분석. 반환: {score: 0-100, label: positive/neutral/negative}"""
    from app.routers.ai import call_llm

    prompt = f"""다음 텍스트의 감정을 분석하세요. 반드시 아래 형식으로만 답하세요:
SCORE: (0-100 사이 정수, 0=매우 부정, 50=중립, 100=매우 긍정)
LABEL: (positive/neutral/negative 중 하나)

텍스트: {text[:1000]}"""

    content, _ = await call_llm(prompt, db)

    # 파싱
    score = 50
    label = "neutral"
    score_match = re.search(r"SCORE:\s*(\d+)", content)
    label_match = re.search(r"LABEL:\s*(positive|neutral|negative)", content)
    if score_match:
        score = min(100, max(0, int(score_match.group(1))))
    if label_match:
        label = label_match.group(1)

    # score 기반 label 보정
    if score < 30:
        label = "negative"
    elif score > 70:
        label = "positive"

    return {"score": score, "label": label}
