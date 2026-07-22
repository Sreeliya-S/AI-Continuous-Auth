from datetime import timedelta
from typing import List, Optional

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.security_question import SecurityQuestion, UserSecurityAnswer
from app.models.user import User
from app.schemas.auth import TokenResponse
from app.schemas.security_question import SecurityQuestionResponse
from app.schemas.user import UserCreate, UserResponse
from app.utils.security import (
    create_access_token,
    generate_session_token,
    hash_answer,
    hash_password,
    verify_answer,
    verify_password,
)


class AuthService:
    def __init__(self, db: Session):
        self.db = db

    def register_user(self, user_data: UserCreate) -> TokenResponse:
        existing = self.db.query(User).filter(User.email == user_data.email).first()
        if existing:
            raise ValueError("Email already registered")

        hashed = hash_password(user_data.password)
        user = User(
            name=user_data.name,
            email=user_data.email,
            password_hash=hashed,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)

        token_data = {"user_id": user.id, "email": user.email}
        expires_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(token_data, expires_delta)

        return TokenResponse(
            access_token=access_token,
            token_type="bearer",
            user=UserResponse.model_validate(user),
        )

    def login_user(self, email: str, password: str) -> TokenResponse:
        user = self.db.query(User).filter(User.email == email).first()
        if not user:
            raise ValueError("Invalid email or password")

        if not verify_password(password, user.password_hash):
            raise ValueError("Invalid email or password")

        token_data = {"user_id": user.id, "email": user.email}
        expires_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(token_data, expires_delta)

        return TokenResponse(
            access_token=access_token,
            token_type="bearer",
            user=UserResponse.model_validate(user),
        )

    def logout_user(self, user_id: int) -> None:
        pass

    def create_security_answers(
        self, user_id: int, answers: List[dict]
    ) -> List[UserSecurityAnswer]:
        created = []
        for item in answers:
            answer_hash = hash_answer(item["answer"])
            security_answer = UserSecurityAnswer(
                user_id=user_id,
                question_id=item["question_id"],
                answer_hash=answer_hash,
            )
            self.db.add(security_answer)
            created.append(security_answer)
        self.db.commit()
        for answer in created:
            self.db.refresh(answer)
        return created

    def get_user_security_questions(self, user_id: int) -> List[dict]:
        user_answers = (
            self.db.query(UserSecurityAnswer)
            .filter(UserSecurityAnswer.user_id == user_id)
            .all()
        )
        result = []
        for ua in user_answers:
            question = (
                self.db.query(SecurityQuestion)
                .filter(SecurityQuestion.id == ua.question_id)
                .first()
            )
            if question:
                result.append(
                    {
                        "id": question.id,
                        "question_text": question.question_text,
                    }
                )
        return result

    def get_random_security_question(self, user_id: int) -> Optional[dict]:
        user_answers = (
            self.db.query(UserSecurityAnswer)
            .filter(UserSecurityAnswer.user_id == user_id)
            .all()
        )
        if not user_answers:
            return None

        import random

        selected = random.choice(user_answers)
        question = (
            self.db.query(SecurityQuestion)
            .filter(SecurityQuestion.id == selected.question_id)
            .first()
        )
        if question:
            return {
                "id": question.id,
                "question_text": question.question_text,
            }
        return None

    def verify_security_answer(
        self, user_id: int, question_id: int, answer: str
    ) -> bool:
        user_answer = (
            self.db.query(UserSecurityAnswer)
            .filter(
                UserSecurityAnswer.user_id == user_id,
                UserSecurityAnswer.question_id == question_id,
            )
            .first()
        )
        if not user_answer:
            return False
        return verify_answer(answer, user_answer.answer_hash)

    def get_user_by_email(self, email: str) -> Optional[User]:
        return self.db.query(User).filter(User.email == email).first()

    def get_user_by_id(self, user_id: int) -> Optional[User]:
        return self.db.query(User).filter(User.id == user_id).first()
