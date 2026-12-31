from pydantic import BaseModel, Field, EmailStr, field_validator
from typing import Annotated, Optional, List, Dict, Any, Literal
from datetime import datetime

# User schemas
class UserRegister(BaseModel):
    name: str = Field(..., min_length=1)
    email: str
    password: str = Field(..., min_length=4)

class UserLogin(BaseModel):
    email: str
    password: str

class LoginStart(BaseModel):
    email: str

Pin = Annotated[str, Field(pattern="^[0-9]{4}$")]

class PinLogin(BaseModel):
    email: str
    pin: Pin

class PinSet(BaseModel):
    pin: Pin
    # The PIN or password in use now. Not needed just after logging in.
    current: Optional[str] = Field(None, max_length=200)

class GoogleLogin(BaseModel):
    credential: str = Field(..., min_length=1, max_length=8192)
    # Set when connecting Google to an account that just signed in with a password.
    expected_email: Optional[str] = None

class AdminSetPasswordRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)

class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str = Field(..., min_length=6)

class DeleteAccountRequest(BaseModel):
    """Accounts without a password confirm with a fresh Google sign-in instead."""
    password: Optional[str] = None
    google_credential: Optional[str] = None

class UserResponse(BaseModel):
    id: str
    name: str
    email: EmailStr
    currency: str = "INR"
    theme: str = "light"
    language: str = "en"
    timezone: str = "UTC"
    has_app: bool = False
    has_pin: bool = False

class APIKeyGenerateRequest(BaseModel):
    name: Optional[str] = "ChatGPT Key"
    days_valid: Optional[int] = 365

class APIKeyResponse(BaseModel):
    api_key: Optional[str] = None
    prefix: Optional[str] = None
    created_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    last_used: Optional[datetime] = None
    is_active: bool = True
    message: Optional[str] = None

# Expense schemas
class ExpenseCreate(BaseModel):
    # Chosen by the phone, so sending the same expense again never adds it twice
    id: Optional[str] = Field(None, pattern="^[0-9a-f]{24}$")
    repeats: Optional[bool] = None # Comes back every month
    amount: float = Field(..., gt=0)
    title: str = Field(..., min_length=1)
    description: Optional[str] = ""
    category: str
    payment_method: str
    date: str # YYYY-MM-DD
    time: Optional[str] = ""
    location: Optional[str] = ""
    receipt_image: Optional[str] = ""
    notes: Optional[str] = ""

class ExpenseUpdate(BaseModel):
    repeats: Optional[bool] = None
    amount: Optional[float] = None
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    payment_method: Optional[str] = None
    date: Optional[str] = None
    time: Optional[str] = None
    location: Optional[str] = None
    receipt_image: Optional[str] = None
    notes: Optional[str] = None

# Category schemas
class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=1)
    color: Optional[str] = "#3B82F6"
    icon: Optional[str] = "Folder"

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    color: Optional[str] = None
    icon: Optional[str] = None

# Budget schemas
class BudgetCreate(BaseModel):
    category: str = Field(..., min_length=1) # "Overall", "Weekly Allowance", or specific category name
    amount: float = Field(..., gt=0, allow_inf_nan=False)
    period: Optional[Literal["monthly", "weekly"]] = None # None keeps what an existing budget has
    reset_day: Optional[str] = "Monday"

# Pocket Money / Allowance Box schemas
def check_iso_date(value: Optional[str]) -> Optional[str]:
    if value is None or not value.strip():
        return None
    try:
        return datetime.strptime(value.strip(), "%Y-%m-%d").strftime("%Y-%m-%d")
    except ValueError:
        raise ValueError("Date must be a real date in YYYY-MM-DD format")

class PocketMoneyCreate(BaseModel):
    amount: float = Field(..., gt=0, allow_inf_nan=False)
    start_date: Optional[str] = None # YYYY-MM-DD
    note: Optional[str] = "From Parent"

    _start_date = field_validator("start_date")(check_iso_date)

class PocketMoneyUpdate(BaseModel):
    amount: Optional[float] = Field(None, gt=0, allow_inf_nan=False)
    start_date: Optional[str] = None
    note: Optional[str] = None

    _start_date = field_validator("start_date")(check_iso_date)

# Invitation schemas
class InvitationCreate(BaseModel):
    email: EmailStr
    permission: str = "view" # "view" only (MVPs requirement)

# Savings Goal schemas
class SavingsGoalCreate(BaseModel):
    title: str = Field(..., min_length=1)
    target_amount: float = Field(..., gt=0)
    saved_amount: float = Field(0.0, ge=0)

class SavingsGoalUpdate(BaseModel):
    title: Optional[str] = None
    target_amount: Optional[float] = None
    saved_amount: Optional[float] = None

# Settings schemas
class SettingsUpdate(BaseModel):
    currency: Optional[str] = None
    theme: Optional[str] = None
    language: Optional[str] = None
    timezone: Optional[str] = None

class RefreshTokenRequest(BaseModel):
    refresh_token: str


# Task schemas
class ChecklistItem(BaseModel):
    id: str
    text: str
    completed: bool = False
    due_date: Optional[str] = None  # YYYY-MM-DD

class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1)
    description: Optional[str] = ""
    checklist: List[ChecklistItem] = []
    due_date: str  # YYYY-MM-DD
    due_time: Optional[str] = ""
    priority: str = "medium"  # low, medium, high
    category: str = "Personal"  # Personal, Work, Study, etc.
    status: str = "Pending"  # Pending, In Progress, Completed, Overdue, Archived
    recurrence: str = "none"  # none, daily, weekly, monthly, yearly
    progress: float = 0.0
    notes: Optional[str] = ""
    start_date: Optional[str] = ""  # YYYY-MM-DD

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    checklist: Optional[List[ChecklistItem]] = None
    due_date: Optional[str] = None
    due_time: Optional[str] = None
    priority: Optional[str] = None
    category: Optional[str] = None
    status: Optional[str] = None
    recurrence: Optional[str] = None
    progress: Optional[float] = None
    notes: Optional[str] = None
    start_date: Optional[str] = None  # YYYY-MM-DD

# AI Extraction schemas
class ExtractedExpenseData(BaseModel):
    title: Optional[str] = None
    amount: Optional[float] = None
    date: Optional[str] = None
    category: Optional[str] = None
    payment_method: Optional[str] = None

class ExtractionResponse(BaseModel):
    extracted: ExtractedExpenseData
    confidence: float

# Voice Agent schemas
class VoiceAgentExpenseItem(BaseModel):
    title: str
    amount: float
    category: Optional[str] = "Other"
    payment_method: Optional[str] = "Cash"
    date: Optional[str] = None  # YYYY-MM-DD
    time: Optional[str] = ""
    location: Optional[str] = ""
    description: Optional[str] = ""

class VoiceAgentRequest(BaseModel):
    narration: str
    conversation_history: Optional[List[Any]] = []
    existing_drafts: Optional[List[Any]] = []
    categories: Optional[List[Any]] = []
    payment_methods: Optional[List[Any]] = []
    currency: Optional[str] = "₹"
    gemini_api_key: Optional[str] = None

class VoiceAgentResponse(BaseModel):
    reply_message: str
    extracted_expenses: List[VoiceAgentExpenseItem]
    confidence: float = 0.95
    requires_clarification: bool = False

