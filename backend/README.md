# AI Attendance Module - Backend Setup

## 1. Clone Repository

bash git clone https://github.com/gaurav25kapoor/AI-Attendance-Module.git cd AI-Attendance-Module/backend 

---

## 2. Create Virtual Environment

### macOS / Linux

bash python3 -m venv venv source venv/bin/activate 

### Windows

bash python -m venv venv venv\Scripts\activate 

---

## 3. Install Dependencies

bash pip install -r requirements.txt 

---

## 4. Start Redis

### Using Docker

bash docker run -d \ --name redis-attendance \ -p 6379:6379 \ redis 

Verify Redis:

bash redis-cli ping 

Expected Output:

bash PONG 

---

## 5. Run Backend

bash uvicorn main:app --reload 

Backend runs at:

text http://127.0.0.1:8000 

Swagger Documentation:

text http://127.0.0.1:8000/docs 

---

## Available APIs

### Register User

http POST /register-face 

Registers a student with name and reference image.

---

### Verify Face

http POST /verify-face 

Verifies identity and performs anti-spoofing checks.

---

### Start Attendance Session

http POST /start-attendance 

Starts a 30-second attendance window.

---

### Check Attendance Session

http GET /attendance-session 

Returns whether attendance is currently active.

---

## Project Components

- FastAPI Backend
- InsightFace Face Recognition
- Silent Face Anti-Spoofing
- Redis Session Management
- Next.js Frontend

---

## Development

Start backend:

bash uvicorn main:app --reload 

Stop backend:

bash CTRL + C 