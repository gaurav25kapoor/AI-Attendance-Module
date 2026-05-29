from redis_client import redis_client

import json
import time

from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware

from insightface.app import FaceAnalysis

from src.anti_spoof_predict import AntiSpoofPredict
from src.generate_patches import CropImage
from src.utility import parse_model_name

import numpy as np
from PIL import Image
import io
import os
from datetime import datetime, timezone

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

print("Loading InsightFace models...")

face_app = FaceAnalysis(name="buffalo_l")
face_app.prepare(ctx_id=-1)

print("InsightFace models loaded")

print("Loading SilentFace anti-spoofing models...")

model_dir = "./resources/anti_spoof_models"

anti_spoof = AntiSpoofPredict(0)

print("SilentFace models loaded")

registered_users = []
attendance_active = False
attendance_started_at = None
attendance_records = []

SIMILARITY_THRESHOLD = 0.45


def get_embedding(image_bytes):
    image = Image.open(
        io.BytesIO(image_bytes)
    ).convert("RGB")

    image_np = np.array(image)

    faces = face_app.get(image_np)

    if len(faces) == 0:
        return None

    return faces[0].embedding


def check_spoof(image_bytes):
    image = Image.open(
        io.BytesIO(image_bytes)
    ).convert("RGB")

    image_np = np.array(image)

    prediction = np.zeros((1, 3))

    for model_name in os.listdir(model_dir):

        h_input, w_input, model_type, scale = (
            parse_model_name(model_name)
        )

        cropper = CropImage()

        param = {
            "org_img": image_np,
            "bbox": anti_spoof.get_bbox(image_np),
            "scale": scale,
            "out_w": w_input,
            "out_h": h_input,
            "crop": True,
        }

        img = cropper.crop(**param)

        prediction += anti_spoof.predict(
            img,
            os.path.join(model_dir, model_name)
        )

    label = np.argmax(prediction)

    confidence = prediction[0][label] / 2

    return label == 1, float(confidence)


def find_student(student_id: str):
    for user in registered_users:
        if user["name"] == student_id:
            return user
    return None


def upsert_student(student_id: str, embedding):
    global registered_users

    for index, user in enumerate(registered_users):
        if user["name"] == student_id:
            registered_users[index] = {
                "name": student_id,
                "embedding": embedding,
            }
            return

    registered_users.append({
        "name": student_id,
        "embedding": embedding,
    })


def cosine_similarity(a, b):
    return float(
        np.dot(a, b)
        / (np.linalg.norm(a) * np.linalg.norm(b))
    )


def verify_student_face(student_id: str, image_bytes):
    student = find_student(student_id)

    if student is None:
        return {
            "success": False,
            "message": "Student not registered",
        }

    is_real, spoof_confidence = check_spoof(image_bytes)

    if not is_real:
        return {
            "success": False,
            "verified": False,
            "message": "Spoof attack detected",
            "spoof_confidence": spoof_confidence,
        }

    live_embedding = get_embedding(image_bytes)

    if live_embedding is None:
        return {
            "success": False,
            "message": "No face detected",
        }

    similarity = cosine_similarity(
        student["embedding"],
        live_embedding,
    )

    verified = similarity > SIMILARITY_THRESHOLD

    return {
        "success": True,
        "verified": bool(verified),
        "similarity": similarity,
        "spoof_confidence": spoof_confidence,
        "message": (
            "Identity verified"
            if verified
            else "Face does not match registered student"
        ),
    }


@app.get("/")
def home():
    return {
        "message": "AI Proctoring Backend Running"
    }


@app.post("/register-face")
async def register_face(
    name: str = Form(...),
    file: UploadFile = File(...)
):
    global registered_users

    image_bytes = await file.read()

    embedding = get_embedding(image_bytes)

    if embedding is None:
        return {
            "success": False,
            "message": "No face detected"
        }

    upsert_student(name, embedding)

    return {
        "success": True,
        "message": f"{name} registered successfully",
        "total_users": len(registered_users)
    }


@app.post("/attendance/start")
def start_attendance():
    global attendance_active, attendance_started_at, attendance_records

    if attendance_active:
        return {
            "success": False,
            "message": "Attendance session is already active",
            "started_at": attendance_started_at,
        }

    attendance_active = True
    attendance_started_at = datetime.now(timezone.utc).isoformat()
    attendance_records = []

    return {
        "success": True,
        "message": "Attendance session started",
        "started_at": attendance_started_at,
    }


@app.post("/attendance/stop")
def stop_attendance():
    global attendance_active, attendance_started_at

    if not attendance_active:
        return {
            "success": False,
            "message": "No active attendance session",
        }

    attendance_active = False

    return {
        "success": True,
        "message": "Attendance session stopped",
        "marked_count": len(attendance_records),
        "marked_students": [
            record["student_id"]
            for record in attendance_records
        ],
    }


@app.get("/attendance/status")
def attendance_status():
    return {
        "active": attendance_active,
        "started_at": attendance_started_at,
        "marked_count": len(attendance_records),
        "marked_students": [
            record["student_id"]
            for record in attendance_records
        ],
    }


@app.get("/students/{student_id}/status")
def student_status(student_id: str):
    already_marked = any(
        record["student_id"] == student_id
        for record in attendance_records
    )

    return {
        "student_id": student_id,
        "registered": find_student(student_id) is not None,
        "attendance_active": attendance_active,
        "already_marked": already_marked,
    }


@app.post("/students/{student_id}/mark-attendance")
async def mark_attendance(
    student_id: str,
    file: UploadFile = File(...)
):
    global attendance_records

    if not attendance_active:
        return {
            "success": False,
            "message": "Attendance session is not active",
        }

    if any(
        record["student_id"] == student_id
        for record in attendance_records
    ):
        return {
            "success": False,
            "message": "Attendance already marked for this session",
        }

    image_bytes = await file.read()
    result = verify_student_face(student_id, image_bytes)

    if not result.get("success") or not result.get("verified"):
        return result

    marked_at = datetime.now(timezone.utc).isoformat()

    attendance_records.append({
        "student_id": student_id,
        "marked_at": marked_at,
        "similarity": result["similarity"],
    })

    return {
        "success": True,
        "verified": True,
        "message": "Attendance marked successfully",
        "similarity": result["similarity"],
        "spoof_confidence": result["spoof_confidence"],
        "marked_at": marked_at,
    }


@app.post("/verify-face")
async def verify_face(file: UploadFile = File(...)):
    global registered_users

    if len(registered_users) == 0:
        return {
            "success": False,
            "message": "No registered users found"
        }

    image_bytes = await file.read()

    is_real, spoof_confidence = check_spoof(image_bytes)

    if not is_real:
        return {
            "success": False,
            "verified": False,
            "message": "Spoof attack detected",
            "spoof_confidence": spoof_confidence
        }

    live_embedding = get_embedding(image_bytes)

    if live_embedding is None:
        return {
            "success": False,
            "message": "No face detected"
        }

    best_similarity = 0
    detected_person = None

    for user in registered_users:

        similarity = np.dot(
            user["embedding"],
            live_embedding
        ) / (
            np.linalg.norm(user["embedding"])
            * np.linalg.norm(live_embedding)
        )

        if similarity > best_similarity:
            best_similarity = similarity
            detected_person = user["name"]

    threshold = 0.45

    verified = best_similarity > threshold

    return {
        "success": True,
        "verified": bool(verified),
        "person": detected_person if verified else "Unknown",
        "similarity": float(best_similarity),
        "spoof_confidence": spoof_confidence
    }

@app.post("/start-attendance")
def start_attendance():

        redis_client.setex(
            "attendance:session",
            30,
            json.dumps({
                "active": True,
                "started_at": time.time()
            })
        )

        return {
            "success": True,
            "message": "Attendance started"
        }


@app.get("/attendance-session")
def attendance_session():

    session = redis_client.get(

        "attendance:session"

    )

    if not session:

        return {

            "active": False

        }

    return json.loads(session)