import uvicorn
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import Column, Integer, String, ForeignKey, Text, create_engine
from sqlalchemy.orm import sessionmaker, Session, relationship, declarative_base
from pydantic import BaseModel
from passlib.context import CryptContext

# --- DATABASE ---
engine = create_engine("sqlite:///./test.db", connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# --- MODELS ---
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True)
    hashed_password = Column(String)
    notes = relationship("Note", back_populates="owner")

class Note(Base):
    __tablename__ = "notes"
    id = Column(Integer, primary_key=True, index=True)
    content = Column(Text)
    owner_id = Column(Integer, ForeignKey("users.id"))
    owner = relationship("User", back_populates="notes")

Base.metadata.create_all(bind=engine)

# --- AUTH ---
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# --- SCHEMAS ---
class UserSchema(BaseModel):
    username: str
    password: str

class NoteSchema(BaseModel):
    content: str

# --- APP ---
app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

def get_db():
    db = SessionLocal()
    try: yield db
    finally: db.close()

@app.post("/register")
def register(user_data: UserSchema, db: Session = Depends(get_db)):
    if db.query(User).filter(User.username == user_data.username).first():
        raise HTTPException(400, "User exists")
    hashed = pwd_context.hash(user_data.password)
    new_user = User(username=user_data.username, hashed_password=hashed)
    db.add(new_user); db.commit()
    return {"message": "Success"}

@app.post("/login")
def login(user_data: UserSchema, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == user_data.username).first()
    if not user or not pwd_context.verify(user_data.password, user.hashed_password):
        raise HTTPException(401, "Invalid credentials")
    return {"id": user.id, "username": user.username}

# UPDATED: Changed from /notes/{user_id} to /notes?user_id=...
@app.get("/notes")
def get_notes(user_id: int, db: Session = Depends(get_db)):
    return db.query(Note).filter(Note.owner_id == user_id).all()

# UPDATED: Changed from /notes/{user_id} to /notes?user_id=...
@app.post("/notes")
def create_note(user_id: int, note: NoteSchema, db: Session = Depends(get_db)):
    db_note = Note(content=note.content, owner_id=user_id)
    db.add(db_note); db.commit(); db.refresh(db_note)
    return db_note

@app.delete("/notes/{note_id}")
def delete_note(note_id: int, db: Session = Depends(get_db)):
    db.query(Note).filter(Note.id == note_id).delete()
    db.commit()
    return {"status": "deleted"}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)