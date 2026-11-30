from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    display_name: str = Field(min_length=1, max_length=120)


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    display_name: str
    created_at: datetime


class AuthResponse(BaseModel):
    user: UserResponse
    session_token: str
    csrf_token: str


class ProfileUpdateRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=120)


class PasswordChangeRequest(BaseModel):
    old_password: str
    new_password: str = Field(min_length=8)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8)


class PartnershipCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    currency: str = Field(default="INR", max_length=3)
    timezone: str = Field(default="Asia/Kolkata", max_length=64)
    start_date: date
    capital_a: Decimal = Field(default=Decimal("5000.00"), ge=0)
    capital_b: Decimal = Field(default=Decimal("5000.00"), ge=0)
    ratio_a: Decimal = Field(default=Decimal("0.5000"), ge=0, le=1)
    ratio_b: Decimal = Field(default=Decimal("0.5000"), ge=0, le=1)
    notes: Optional[str] = None


class PartnershipMemberResponse(BaseModel):
    id: UUID
    user_id: UUID
    email: str
    display_name: str
    role: str
    joined_at: datetime


class PartnershipAgreementResponse(BaseModel):
    id: UUID
    partnership_id: UUID
    effective_date: date
    member_a_id: UUID
    member_b_id: Optional[UUID]
    capital_a: str
    capital_b: str
    ratio_a: str
    ratio_b: str
    notes: Optional[str]
    confirmed_by_a_at: Optional[datetime]
    confirmed_by_b_at: Optional[datetime]
    status: str
    created_at: datetime


class PartnershipResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    currency: str
    timezone: str
    start_date: date
    created_at: datetime
    members: list[PartnershipMemberResponse]
    agreement: Optional[PartnershipAgreementResponse] = None



class InvitationCreateRequest(BaseModel):
    email: EmailStr


class InvitationResponse(BaseModel):
    id: UUID
    partnership_id: UUID
    partnership_name: str
    email: str
    invitation_token: Optional[str] = None
    expires_at: datetime
    created_at: datetime


class InvitationAcceptRequest(BaseModel):
    token: str
