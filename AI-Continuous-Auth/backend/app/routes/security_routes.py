from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.security_question import SecurityQuestion
from app.models.user import User
from app.schemas.security_question import (
    SecurityAnswerBatch,
    SecurityQuestionResponse,
    SecurityVerificationRequest,
    SecurityVerificationResponse,
)
from app.services.auth_service import AuthService
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/security", tags=["Security Questions"])


@router.get("/questions", response_model=List[SecurityQuestionResponse])
def get_all_security_questions(db: Session = Depends(get_db)):
    questions = db.query(SecurityQuestion).all()
    return questions


@router.post("/answers", status_code=status.HTTP_201_CREATED)
def submit_security_answers(
    batch: SecurityAnswerBatch,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = AuthService(db)
    answers_data = [
        {"question_id": a.question_id, "answer": a.answer}
        for a in batch.answers
    ]
    created = service.create_security_answers(current_user.id, answers_data)
    return {"message": f"Successfully saved {len(created)} security answers"}


@router.post("/verify", response_model=SecurityVerificationResponse)
def verify_security_answer(
    request: SecurityVerificationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = AuthService(db)
    verified = service.verify_security_answer(
        current_user.id, request.question_id, request.answer
    )

    if verified:
        return SecurityVerificationResponse(
            verified=True,
            question_id=None,
            question_text=None,
            attempts_remaining=3,
        )

    next_question = service.get_random_security_question(current_user.id)
    return SecurityVerificationResponse(
        verified=False,
        question_id=next_question["id"] if next_question else None,
        question_text=next_question["question_text"] if next_question else None,
        attempts_remaining=2,
    )


@router.get("/my-questions", response_model=List[SecurityQuestionResponse])
def get_my_security_questions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = AuthService(db)
    questions = service.get_user_security_questions(current_user.id)
    return [SecurityQuestionResponse(**q) for q in questions]
