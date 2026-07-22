from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base


class SecurityQuestion(Base):
    __tablename__ = "security_questions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    question_text = Column(String(500), nullable=False)

    user_answers = relationship(
        "UserSecurityAnswer", back_populates="question", cascade="all, delete-orphan"
    )


class UserSecurityAnswer(Base):
    __tablename__ = "user_security_answers"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    question_id = Column(
        Integer, ForeignKey("security_questions.id"), nullable=False, index=True
    )
    answer_hash = Column(String(255), nullable=False)

    user = relationship("User", back_populates="security_answers")
    question = relationship("SecurityQuestion", back_populates="user_answers")
