from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    DateTime,
    ForeignKey,
    JSON,
)
from sqlalchemy.orm import relationship
from app.core.database import Base


class BehaviorProfile(Base):
    __tablename__ = "behavior_profiles"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(
        Integer, ForeignKey("users.id"), unique=True, nullable=False, index=True
    )
    model_path = Column(String(500), nullable=True)
    feature_stats = Column(JSON, nullable=True)
    created_at = Column(
        DateTime, default=lambda: datetime.now(timezone.utc), nullable=False
    )
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=True,
    )

    user = relationship("User", back_populates="behavior_profile")


class BehaviorLog(Base):
    __tablename__ = "behavior_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(
        Integer, ForeignKey("users.id"), nullable=False, index=True
    )

    typing_speed = Column(Float, nullable=True)
    hold_time = Column(Float, nullable=True)
    flight_time = Column(Float, nullable=True)
    digraph_time = Column(Float, nullable=True)
    trigraph_time = Column(Float, nullable=True)
    error_rate = Column(Float, nullable=True)
    backspace_ratio = Column(Float, nullable=True)

    mouse_speed = Column(Float, nullable=True)
    mouse_acceleration = Column(Float, nullable=True)
    click_duration = Column(Float, nullable=True)
    cursor_curvature = Column(Float, nullable=True)
    mouse_idle_time = Column(Float, nullable=True)
    travel_distance = Column(Float, nullable=True)

    scroll_speed = Column(Float, nullable=True)
    scroll_distance = Column(Float, nullable=True)
    scroll_pause_duration = Column(Float, nullable=True)
    scroll_frequency = Column(Float, nullable=True)

    similarity_score = Column(Float, nullable=True)
    confidence_score = Column(Float, nullable=True)
    risk_level = Column(String(20), nullable=True)

    timestamp = Column(
        DateTime, default=lambda: datetime.now(timezone.utc), nullable=False
    )

    user = relationship("User", back_populates="behavior_logs")
