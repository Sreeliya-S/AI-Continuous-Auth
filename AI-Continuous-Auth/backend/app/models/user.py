from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    typing_baseline = Column(Float, nullable=True)
    is_admin = Column(Boolean, default=False, nullable=False)
    created_at = Column(
        DateTime, default=lambda: datetime.now(timezone.utc), nullable=False
    )
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=True,
    )

    security_answers = relationship(
        "UserSecurityAnswer", back_populates="user", cascade="all, delete-orphan"
    )
    behavior_profile = relationship(
        "BehaviorProfile", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    behavior_logs = relationship(
        "BehaviorLog", back_populates="user", cascade="all, delete-orphan"
    )
    authentication_logs = relationship(
        "AuthenticationLog", back_populates="user", cascade="all, delete-orphan"
    )
