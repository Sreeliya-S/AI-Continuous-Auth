from typing import List, Optional
from pydantic import BaseModel


class SecurityQuestionResponse(BaseModel):
    id: int
    question_text: str

    class Config:
        from_attributes = True


class SecurityAnswerCreate(BaseModel):
    question_id: int
    answer: str


class SecurityAnswerBatch(BaseModel):
    answers: List[SecurityAnswerCreate]


class SecurityVerificationRequest(BaseModel):
    question_id: int
    answer: str


class SecurityVerificationResponse(BaseModel):
    verified: bool
    question_id: Optional[int] = None
    question_text: Optional[str] = None
    attempts_remaining: int = 3
