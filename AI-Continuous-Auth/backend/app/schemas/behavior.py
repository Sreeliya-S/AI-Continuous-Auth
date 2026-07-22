from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class KeyboardData(BaseModel):
    typing_speed: float
    hold_time: float
    flight_time: float
    digraph_time: float
    trigraph_time: float
    error_rate: float
    backspace_ratio: float


class MouseData(BaseModel):
    speed: float
    acceleration: float
    click_duration: float
    cursor_curvature: float
    idle_time: float
    travel_distance: float


class ScrollData(BaseModel):
    speed: float
    distance: float
    pause_duration: float
    frequency: float


class BehaviorCapture(BaseModel):
    keyboard: KeyboardData
    mouse: MouseData
    scroll: ScrollData


class BehaviorLogCreate(BehaviorCapture):
    similarity_score: Optional[float] = None
    confidence_score: Optional[float] = None
    risk_level: Optional[str] = None


class BehaviorProfileResponse(BaseModel):
    id: int
    user_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class BehaviorVerifyRequest(BaseModel):
    keyboard: KeyboardData
    mouse: MouseData
    scroll: ScrollData


class BehaviorVerifyResponse(BaseModel):
    similarity_score: float
    confidence_score: float
    risk_level: str
    verified: bool
