"""부정행위 탐지 서비스 - PyOD 기반 이상치 탐지"""
import logging
from datetime import datetime, timezone, timedelta
from collections import Counter
from typing import List, Dict

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models import SystemLog, Notification

logger = logging.getLogger(__name__)


async def _get_log_features(db: AsyncSession, days: int = 7) -> tuple:
    """시스템 로그에서 이상 탐지용 피처 추출"""
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    logs = (await db.execute(
        select(SystemLog).where(SystemLog.created_at >= cutoff).order_by(SystemLog.created_at)
    )).scalars().all()

    if not logs:
        return [], []

    # 사용자별 행동 집계
    user_actions: Dict[int, Dict] = {}
    for log in logs:
        uid = log.user_id or 0
        if uid not in user_actions:
            user_actions[uid] = {
                "total_actions": 0,
                "unique_actions": set(),
                "hours": [],
                "ips": set(),
                "entity_types": Counter(),
                "delete_count": 0,
                "bulk_read_count": 0,
            }
        ua = user_actions[uid]
        ua["total_actions"] += 1
        ua["unique_actions"].add(log.action)
        if log.created_at:
            ua["hours"].append(log.created_at.hour)
        if log.ip_address:
            ua["ips"].add(log.ip_address)
        if log.entity_type:
            ua["entity_types"][log.entity_type] += 1
        if log.action and "delete" in log.action.lower():
            ua["delete_count"] += 1
        if log.action and any(k in log.action.lower() for k in ["list", "export", "download", "search"]):
            ua["bulk_read_count"] += 1

    # 피처 벡터 생성
    features = []
    user_ids = []
    for uid, ua in user_actions.items():
        off_hours = sum(1 for h in ua["hours"] if h < 6 or h > 22)
        features.append([
            ua["total_actions"],
            len(ua["unique_actions"]),
            len(ua["ips"]),
            off_hours,
            ua["delete_count"],
            ua["bulk_read_count"],
        ])
        user_ids.append(uid)

    return features, user_ids


async def scan_for_fraud(db: AsyncSession) -> List[Dict]:
    """이상 행동 스캔"""
    features, user_ids = await _get_log_features(db)

    if len(features) < 3:
        return []

    alerts = []

    try:
        import numpy as np
        from pyod.models.iforest import IForest

        X = np.array(features, dtype=float)
        clf = IForest(contamination=0.1, random_state=42)
        clf.fit(X)
        scores = clf.decision_scores_
        labels = clf.labels_  # 0=정상, 1=이상

        for i, (uid, label, score) in enumerate(zip(user_ids, labels, scores)):
            if label == 1:
                f = features[i]
                reasons = []
                if f[3] > 5:
                    reasons.append(f"비업무시간 활동 {f[3]}건")
                if f[4] > 3:
                    reasons.append(f"삭제 작업 {f[4]}건")
                if f[5] > 20:
                    reasons.append(f"대량 조회 {f[5]}건")
                if f[2] > 3:
                    reasons.append(f"다중 IP {f[2]}개")
                if not reasons:
                    reasons.append(f"비정상 행동 패턴 (score: {score:.2f})")

                alerts.append({
                    "user_id": uid,
                    "anomaly_score": round(float(score), 3),
                    "total_actions": f[0],
                    "reasons": reasons,
                    "severity": "high" if score > 0.5 else "medium",
                })

    except ImportError:
        logger.warning("pyod not installed, using simple heuristic")
        # 간단한 휴리스틱 기반 탐지
        for i, (uid, f) in enumerate(zip(user_ids, features)):
            reasons = []
            if f[3] > 10:
                reasons.append(f"비업무시간 활동 {f[3]}건")
            if f[4] > 5:
                reasons.append(f"삭제 작업 {f[4]}건")
            if f[5] > 30:
                reasons.append(f"대량 조회 {f[5]}건")
            if reasons:
                alerts.append({
                    "user_id": uid,
                    "anomaly_score": 0.7,
                    "total_actions": f[0],
                    "reasons": reasons,
                    "severity": "medium",
                })

    # 알림 생성
    for alert in alerts:
        # 관리자에게 알림 (user_id=1 가정)
        notif = Notification(
            user_id=1,
            title=f"보안 알림: 사용자 #{alert['user_id']} 비정상 행동 감지",
            message=f"이유: {', '.join(alert['reasons'])}",
            notification_type="fraud_alert",
        )
        db.add(notif)

    if alerts:
        await db.commit()

    return alerts
