"""경쟁사 뉴스 크롤링 서비스 - trafilatura 기반"""
import asyncio
import logging
from datetime import datetime, timezone
from typing import List, Dict

import httpx
import trafilatura
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.market_intelligence import MarketSignal, SignalType

logger = logging.getLogger(__name__)

KEYWORDS = ["Autodesk", "Solidworks", "PTC", "Siemens NX", "CATIA", "BricsCAD"]

GOOGLE_NEWS_RSS = "https://news.google.com/rss/search?q={keyword}&hl=ko&gl=KR&ceid=KR:ko"


def _extract_article(url: str) -> dict | None:
    """trafilatura로 기사 본문 추출"""
    try:
        downloaded = trafilatura.fetch_url(url)
        if not downloaded:
            return None
        result = trafilatura.extract(downloaded, include_comments=False, include_tables=False, output_format="json")
        if result:
            import json
            data = json.loads(result)
            return {
                "title": data.get("title", ""),
                "text": data.get("text", "")[:500],
                "source": data.get("source", ""),
                "date": data.get("date", ""),
            }
    except Exception as e:
        logger.warning(f"Article extraction failed for {url}: {e}")
    return None


async def crawl_competitor_news(db: AsyncSession, max_per_keyword: int = 5) -> Dict:
    """Google News RSS에서 경쟁사 뉴스 크롤링 후 MarketSignal에 저장"""
    stats = {"crawled": 0, "saved": 0, "errors": 0}

    for keyword in KEYWORDS:
        try:
            rss_url = GOOGLE_NEWS_RSS.format(keyword=keyword.replace(" ", "+"))
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(rss_url)
                if resp.status_code != 200:
                    stats["errors"] += 1
                    continue

            # RSS XML 파싱
            from xml.etree import ElementTree
            root = ElementTree.fromstring(resp.text)
            items = root.findall(".//item")[:max_per_keyword]

            for item in items:
                title = item.findtext("title", "")
                link = item.findtext("link", "")
                pub_date = item.findtext("pubDate", "")
                stats["crawled"] += 1

                # 중복 체크
                existing = (await db.execute(
                    select(MarketSignal).where(
                        MarketSignal.title == title[:300],
                        MarketSignal.signal_type == SignalType.competitor_threat,
                    )
                )).scalar_one_or_none()
                if existing:
                    continue

                # 본문 추출 (동기 작업을 스레드에서 실행)
                article = await asyncio.to_thread(_extract_article, link)
                description = article["text"] if article else title

                signal = MarketSignal(
                    signal_type=SignalType.competitor_threat,
                    severity="medium",
                    title=title[:300],
                    description=f"[{keyword}] {description[:500]}",
                    company_name=keyword,
                    related_keywords=[keyword],
                    is_read=False,
                    is_actioned=False,
                )
                db.add(signal)
                stats["saved"] += 1

        except Exception as e:
            logger.error(f"News crawl error for {keyword}: {e}")
            stats["errors"] += 1

    await db.commit()
    return stats
