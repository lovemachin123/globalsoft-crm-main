"""
Memo (shared anonymous sticky-note board) model.

Privacy model:
- created_by stores user ID for operational/legal purposes only.
- This field is NEVER exposed in normal API responses.
- Ordinary users see memos as anonymous.
- Only system admins with direct DB access can trace authorship.
- 운영정책 필요: Retention policy, access audit logging scope TBD.
"""

from sqlalchemy import Column, Integer, String, Text, Float, Boolean, DateTime, Enum as SAEnum, func
from app.database import Base
import enum


class MemoColor(str, enum.Enum):
    yellow = "yellow"
    blue = "blue"
    green = "green"
    pink = "pink"
    purple = "purple"
    orange = "orange"
    white = "white"


class Memo(Base):
    __tablename__ = "memos"

    id = Column(Integer, primary_key=True, autoincrement=True)
    board_id = Column(String(50), nullable=False, default="default", index=True)
    content = Column(Text, nullable=False, default="")
    content_format = Column(String(20), nullable=False, default="plaintext")  # plaintext | markdown
    pos_x = Column(Float, nullable=False, default=100.0)
    pos_y = Column(Float, nullable=False, default=100.0)
    width = Column(Float, nullable=False, default=240.0)
    height = Column(Float, nullable=False, default=200.0)
    z_index = Column(Integer, nullable=False, default=1)
    color = Column(SAEnum(MemoColor), nullable=False, default=MemoColor.yellow)
    is_archived = Column(Boolean, nullable=False, default=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # PRIVATE: Never exposed in API responses to ordinary users.
    # Stored for operational/security/legal purposes only.
    created_by = Column(Integer, nullable=True)
    last_edited_by = Column(Integer, nullable=True)
