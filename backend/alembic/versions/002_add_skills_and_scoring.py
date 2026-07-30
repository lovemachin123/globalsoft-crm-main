"""add skills table, customer scoring, ticket sentiment

Revision ID: 002_skills_scoring
Revises: 001_initial
Create Date: 2026-03-20
"""
from alembic import op
import sqlalchemy as sa

revision = "002_skills_scoring"
down_revision = "001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Skills table
    op.create_table(
        "skills",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("skill_key", sa.String(50), unique=True, nullable=False, index=True),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("category", sa.String(20), nullable=False, server_default="active"),
        sa.Column("is_enabled", sa.Boolean(), server_default="false"),
        sa.Column("config", sa.JSON(), server_default="{}"),
        sa.Column("icon", sa.String(50)),
        sa.Column("color", sa.String(20)),
        sa.Column("sort_order", sa.Integer(), server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Customer scoring fields
    op.add_column("customers", sa.Column("churn_score", sa.Float(), nullable=True))
    op.add_column("customers", sa.Column("lead_score", sa.Float(), nullable=True))
    op.add_column("customers", sa.Column("score_updated_at", sa.DateTime(timezone=True), nullable=True))

    # Ticket sentiment fields
    op.add_column("support_tickets", sa.Column("sentiment_score", sa.Float(), nullable=True))
    op.add_column("support_tickets", sa.Column("sentiment_label", sa.String(20), nullable=True))


def downgrade() -> None:
    op.drop_column("support_tickets", "sentiment_label")
    op.drop_column("support_tickets", "sentiment_score")
    op.drop_column("customers", "score_updated_at")
    op.drop_column("customers", "lead_score")
    op.drop_column("customers", "churn_score")
    op.drop_table("skills")
