from fastapi import FastAPI, HTTPException, Depends, Request, BackgroundTasks
from fastapi.security import HTTPBearer
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, validator
from typing import Optional, List
import os
import uuid
import hashlib
import hmac
import base64
import time
from datetime import datetime, timedelta
import motor.motor_asyncio
from pymongo import MongoClient
import jwt
from passlib.context import CryptContext
import httpx

app = FastAPI(title="IPTV Service", version="1.0.0")

# CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB setup
MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
client = MongoClient(MONGO_URL)
db = client["iptv_service"]

# Collections
users_collection = db["users"]
subscriptions_collection = db["subscriptions"]
channels_collection = db["channels"]
payments_collection = db["payments"]

# Security setup
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "your-secret-key-here")
ALGORITHM = "HS256"

# PayTR Configuration (will be set when user provides keys)
PAYTR_CONFIG = {
    'merchant_id': os.getenv('PAYTR_MERCHANT_ID', ''),
    'merchant_key': os.getenv('PAYTR_MERCHANT_KEY', ''),
    'merchant_salt': os.getenv('PAYTR_MERCHANT_SALT', ''),
    'base_url': 'https://www.paytr.com',
    'test_mode': int(os.getenv('PAYTR_TEST_MODE', '1'))
}

# Models
class UserRegister(BaseModel):
    email: str = Field(..., description="User email")
    password: str = Field(..., min_length=6, description="User password")
    full_name: str = Field(..., max_length=100, description="Full name")
    phone: str = Field(..., description="Phone number")
    address: str = Field(..., max_length=500, description="Address")
    
    @validator('email')
    def validate_email(cls, v):
        if '@' not in v:
            raise ValueError('Invalid email format')
        return v.lower()
    
    @validator('phone')
    def validate_phone(cls, v):
        # Turkish phone format validation
        import re
        pattern = r'^(\+90|0)?5\d{9}$'
        if not re.match(pattern, v.replace(' ', '').replace('-', '')):
            raise ValueError('Geçerli bir Türk telefon numarası giriniz')
        return v

class UserLogin(BaseModel):
    email: str
    password: str

class SubscriptionCreate(BaseModel):
    plan_type: str = Field(..., pattern="^(3|6|12)_month$")
    payment_method: str = Field(..., pattern="^(paytr|bank_transfer)$")

class Channel(BaseModel):
    id: str
    name: str
    category: str
    logo_url: str
    description: Optional[str] = None

class PaymentCreate(BaseModel):
    subscription_id: str
    amount: float
    method: str

# Utility functions
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(hours=24)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(token: str = Depends(security)):
    credentials_exception = HTTPException(
        status_code=401,
        detail="Kimlik doğrulama başarısız",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        payload = jwt.decode(token.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except jwt.PyJWTError:
        raise credentials_exception
    
    user = users_collection.find_one({"_id": user_id})
    if user is None:
        raise credentials_exception
    
    return user

def get_subscription_price(plan_type: str) -> float:
    prices = {
        "3_month": 400.0,
        "6_month": 700.0,
        "12_month": 1250.0
    }
    return prices.get(plan_type, 0.0)

# Sample channels data
SAMPLE_CHANNELS = [
    {"id": "1", "name": "TRT 1", "category": "Genel", "logo_url": "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?w=100&h=100&fit=crop", "description": "Türkiye'nin ana kanalı"},
    {"id": "2", "name": "Kanal D", "category": "Genel", "logo_url": "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?w=100&h=100&fit=crop", "description": "Popüler dizi ve programlar"},
    {"id": "3", "name": "Show TV", "category": "Genel", "logo_url": "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?w=100&h=100&fit=crop", "description": "Eğlence ve haber"},
    {"id": "4", "name": "ATV", "category": "Genel", "logo_url": "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?w=100&h=100&fit=crop", "description": "Haberler ve diziler"},
    {"id": "5", "name": "Fox TV", "category": "Genel", "logo_url": "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?w=100&h=100&fit=crop", "description": "Haber ve eğlence"},
    {"id": "6", "name": "CNN Türk", "category": "Haber", "logo_url": "https://images.unsplash.com/photo-1495020689067-958852a7765e?w=100&h=100&fit=crop", "description": "24 saat haber"},
    {"id": "7", "name": "NTV", "category": "Haber", "logo_url": "https://images.unsplash.com/photo-1495020689067-958852a7765e?w=100&h=100&fit=crop", "description": "Haber ve finans"},
    {"id": "8", "name": "TRT Spor", "category": "Spor", "logo_url": "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=100&h=100&fit=crop", "description": "Spor müsabakaları"},
    {"id": "9", "name": "beIN Sports", "category": "Spor", "logo_url": "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=100&h=100&fit=crop", "description": "Futbol ve spor"},
    {"id": "10", "name": "Disney Channel", "category": "Çocuk", "logo_url": "https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=100&h=100&fit=crop", "description": "Çocuk programları"}
]

@app.on_event("startup")
async def startup_event():
    # Initialize channels collection if empty
    if channels_collection.count_documents({}) == 0:
        channels_collection.insert_many(SAMPLE_CHANNELS)

# Authentication endpoints
@app.post("/api/auth/register")
async def register(user_data: UserRegister):
    # Check if user already exists
    if users_collection.find_one({"email": user_data.email}):
        raise HTTPException(status_code=400, detail="Bu email ile kayıtlı kullanıcı zaten var")
    
    # Create user
    user_id = str(uuid.uuid4())
    hashed_password = hash_password(user_data.password)
    
    user_doc = {
        "_id": user_id,
        "email": user_data.email,
        "password": hashed_password,
        "full_name": user_data.full_name,
        "phone": user_data.phone,
        "address": user_data.address,
        "created_at": datetime.utcnow(),
        "is_active": True,
        "trial_used": False,
        "trial_start_time": None,
        "trial_end_time": None
    }
    
    users_collection.insert_one(user_doc)
    
    # Create access token
    access_token = create_access_token(data={"sub": user_id})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user_id,
            "email": user_data.email,
            "full_name": user_data.full_name
        }
    }

@app.post("/api/auth/login")
async def login(user_data: UserLogin):
    user = users_collection.find_one({"email": user_data.email})
    
    if not user or not verify_password(user_data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Email veya şifre hatalı")
    
    if not user.get("is_active", True):
        raise HTTPException(status_code=401, detail="Hesabınız deaktive edilmiş")
    
    access_token = create_access_token(data={"sub": user["_id"]})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user["_id"],
            "email": user["email"],
            "full_name": user["full_name"]
        }
    }

# Trial endpoints
@app.post("/api/trial/start")
async def start_trial(current_user: dict = Depends(get_current_user)):
    if current_user.get("trial_used", False):
        raise HTTPException(status_code=400, detail="Deneme süresi daha önce kullanılmış")
    
    # Start 2-hour trial
    start_time = datetime.utcnow()
    end_time = start_time + timedelta(hours=2)
    
    users_collection.update_one(
        {"_id": current_user["_id"]},
        {
            "$set": {
                "trial_used": True,
                "trial_start_time": start_time,
                "trial_end_time": end_time
            }
        }
    )
    
    return {
        "message": "2 saatlik deneme süresi başlatıldı",
        "trial_start": start_time.isoformat(),
        "trial_end": end_time.isoformat(),
        "remaining_seconds": 7200
    }

@app.get("/api/trial/status")
async def get_trial_status(current_user: dict = Depends(get_current_user)):
    if not current_user.get("trial_used", False):
        return {
            "trial_available": True,
            "trial_active": False,
            "remaining_seconds": 0
        }
    
    if not current_user.get("trial_end_time"):
        return {
            "trial_available": False,
            "trial_active": False,
            "remaining_seconds": 0
        }
    
    end_time = current_user["trial_end_time"]
    now = datetime.utcnow()
    
    if now < end_time:
        remaining_seconds = int((end_time - now).total_seconds())
        return {
            "trial_available": False,
            "trial_active": True,
            "remaining_seconds": remaining_seconds,
            "trial_end": end_time.isoformat()
        }
    else:
        return {
            "trial_available": False,
            "trial_active": False,
            "remaining_seconds": 0,
            "trial_expired": True
        }

# Subscription endpoints
@app.get("/api/subscriptions/plans")
async def get_subscription_plans():
    return [
        {"id": "3_month", "name": "3 Aylık Paket", "duration_months": 3, "price": 400.0, "currency": "TRY"},
        {"id": "6_month", "name": "6 Aylık Paket", "duration_months": 6, "price": 700.0, "currency": "TRY"},
        {"id": "12_month", "name": "12 Aylık Paket", "duration_months": 12, "price": 1250.0, "currency": "TRY"}
    ]

@app.post("/api/subscriptions/create")
async def create_subscription(
    subscription_data: SubscriptionCreate,
    current_user: dict = Depends(get_current_user)
):
    price = get_subscription_price(subscription_data.plan_type)
    if price == 0:
        raise HTTPException(status_code=400, detail="Geçersiz paket türü")
    
    subscription_id = str(uuid.uuid4())
    
    # Create subscription
    subscription_doc = {
        "_id": subscription_id,
        "user_id": current_user["_id"],
        "plan_type": subscription_data.plan_type,
        "price": price,
        "payment_method": subscription_data.payment_method,
        "status": "pending",
        "created_at": datetime.utcnow(),
        "start_date": None,
        "end_date": None
    }
    
    subscriptions_collection.insert_one(subscription_doc)
    
    if subscription_data.payment_method == "bank_transfer":
        return {
            "subscription_id": subscription_id,
            "payment_method": "bank_transfer",
            "amount": price,
            "bank_info": {
                "bank_name": "Ziraat Bankası",
                "account_name": "IPTV Hizmetleri Ltd.",
                "iban": "TR33 0001 0000 0000 0000 0000 01",
                "description": f"IPTV Abonelik - {subscription_id}"
            },
            "message": "Havale/EFT ile ödeme için yukarıdaki bilgileri kullanın"
        }
    
    # For PayTR payment, return payment session (will be implemented when keys are provided)
    return {
        "subscription_id": subscription_id,
        "payment_method": "paytr",
        "amount": price,
        "message": "PayTR entegrasyonu için API keys gerekli"
    }

@app.get("/api/user/subscriptions")
async def get_user_subscriptions(current_user: dict = Depends(get_current_user)):
    subscriptions = list(subscriptions_collection.find({"user_id": current_user["_id"]}))
    
    for sub in subscriptions:
        sub["id"] = sub.pop("_id")
    
    return subscriptions

@app.get("/api/user/payments")
async def get_user_payments(current_user: dict = Depends(get_current_user)):
    payments = list(payments_collection.find({"user_id": current_user["_id"]}))
    
    for payment in payments:
        payment["id"] = payment.pop("_id")
    
    return payments

# Channels endpoint
@app.get("/api/channels")
async def get_channels(current_user: dict = Depends(get_current_user)):
    # Check if user has active subscription or trial
    trial_status = await get_trial_status(current_user)
    active_subscription = subscriptions_collection.find_one({
        "user_id": current_user["_id"],
        "status": "active"
    })
    
    if not trial_status.get("trial_active") and not active_subscription:
        raise HTTPException(status_code=403, detail="Aktif abonelik veya deneme süresi gerekli")
    
    channels = list(channels_collection.find({}))
    for channel in channels:
        # Convert ObjectId to string if needed
        if "_id" in channel:
            channel["id"] = str(channel.pop("_id"))
        # Ensure all fields are JSON serializable
        for key, value in channel.items():
            if hasattr(value, '__dict__') or str(type(value)).startswith('<'):
                channel[key] = str(value)
    
    return channels

@app.get("/api/user/profile")
async def get_user_profile(current_user: dict = Depends(get_current_user)):
    return {
        "id": current_user["_id"],
        "email": current_user["email"],
        "full_name": current_user["full_name"],
        "phone": current_user["phone"],
        "address": current_user["address"],
        "created_at": current_user["created_at"].isoformat(),
        "trial_used": current_user.get("trial_used", False)
    }

# Health check
@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)