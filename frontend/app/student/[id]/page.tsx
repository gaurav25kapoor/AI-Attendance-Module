"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";

import {
  getStudentStatus,
  markAttendance,
  registerFace,
} from "@/lib/api";

type StudentMeta = {
  registered: boolean;
  attendance_active: boolean;
  already_marked: boolean;
};

export default function StudentPage() {
  const params = useParams();
  const studentId = decodeURIComponent(String(params.id ?? ""));
  const webcamRef = useRef<Webcam>(null);

  const [meta, setMeta] = useState<StudentMeta | null>(null);
  const [status, setStatus] = useState("");
  const [similarity, setSimilarity] = useState<number | null>(null);
  const [spoofConfidence, setSpoofConfidence] = useState<number | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registerImage, setRegisterImage] = useState<File | null>(null);
  const [activeTab, setActiveTab] = useState<"register" | "attendance">(
    "register"
  );

  const refreshMeta = useCallback(async () => {
    if (!studentId) return;

    try {
      const data = await getStudentStatus(studentId);
      setMeta({
        registered: data.registered,
        attendance_active: data.attendance_active,
        already_marked: data.already_marked,
      });
    } catch {
      setStatus("Could not load student status. Is the backend running?");
    }
  }, [studentId]);

  useEffect(() => {
    refreshMeta();
  }, [refreshMeta]);

  useEffect(() => {
    const interval = setInterval(refreshMeta, 5000);
    return () => clearInterval(interval);
  }, [refreshMeta]);

  const captureWebcamBlob = async (): Promise<Blob | null> => {
    if (!webcamRef.current) return null;

    const screenshot = webcamRef.current.getScreenshot();
    if (!screenshot) return null;

    return fetch(screenshot).then((res) => res.blob());
  };

  const handleRegisterFromFile = async () => {
    if (!registerImage) {
      setStatus("Choose a photo to register your face");
      return;
    }

    setLoading(true);
    setStatus("");

    try {
      const data = await registerFace(studentId, registerImage);
      setStatus(data.message);
      setRegisterImage(null);
      await refreshMeta();
    } catch {
      setStatus("Face registration failed");
    }

    setLoading(false);
  };

  const handleRegisterFromCamera = async () => {
    const blob = await captureWebcamBlob();
    if (!blob) {
      setStatus("Could not capture from camera");
      return;
    }

    setLoading(true);
    setStatus("");

    try {
      const data = await registerFace(studentId, blob);
      setStatus(data.message);
      await refreshMeta();
    } catch {
      setStatus("Face registration failed");
    }

    setLoading(false);
  };

  const handleMarkAttendance = async () => {
    if (!meta?.attendance_active) {
      setStatus("Attendance is not open. Wait for your instructor to start it.");
      return;
    }

    if (meta.already_marked) {
      setStatus("You have already marked attendance this session.");
      return;
    }

    if (!meta.registered) {
      setStatus("Register your face before marking attendance.");
      return;
    }

    const blob = await captureWebcamBlob();
    if (!blob) {
      setStatus("Could not capture from camera");
      return;
    }

    setLoading(true);
    setStatus("");
    setSimilarity(null);
    setSpoofConfidence(null);

    try {
      const data = await markAttendance(studentId, blob);

      if (data.message === "Spoof attack detected") {
        setStatus("Spoof attack detected — use a live camera");
        setSpoofConfidence(data.spoof_confidence ?? null);
        setLoading(false);
        return;
      }

      setStatus(data.message);
      setSimilarity(data.similarity ?? null);
      setSpoofConfidence(data.spoof_confidence ?? null);
      await refreshMeta();
    } catch {
      setStatus("Failed to mark attendance");
    }

    setLoading(false);
  };

  const successStatus =
    status.includes("successfully") ||
    status.includes("registered") ||
    status === "Identity verified" ||
    status.includes("Attendance marked");

  if (!studentId) {
    return (
      <main className="min-h-screen bg-black text-white px-6 py-10">
        <p>Invalid student link.</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black text-white px-6 py-10">
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <Link
            href="/"
            className="text-zinc-400 hover:text-white text-sm mb-4 inline-block"
          >
            ← Home
          </Link>
          <h1 className="text-4xl font-bold mb-2">Student portal</h1>
          <p className="text-zinc-400">
            ID:{" "}
            <span className="text-white font-mono text-lg">{studentId}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-3 text-sm">
          <span
            className={`px-4 py-2 rounded-xl border ${
              meta?.registered
                ? "bg-green-600/20 text-green-400 border-green-600"
                : "bg-zinc-900 text-zinc-400 border-zinc-700"
            }`}
          >
            {meta?.registered ? "Face registered" : "Not registered"}
          </span>
          <span
            className={`px-4 py-2 rounded-xl border ${
              meta?.attendance_active
                ? "bg-blue-600/20 text-blue-400 border-blue-600"
                : "bg-zinc-900 text-zinc-400 border-zinc-700"
            }`}
          >
            {meta?.attendance_active
              ? "Attendance open"
              : "Attendance closed"}
          </span>
          {meta?.already_marked && (
            <span className="px-4 py-2 rounded-xl border bg-green-600/20 text-green-400 border-green-600">
              Marked this session
            </span>
          )}
        </div>

        <div className="flex gap-2 border-b border-zinc-800 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("register")}
            className={`px-5 py-2 rounded-xl font-medium transition ${
              activeTab === "register"
                ? "bg-zinc-800 text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Register face
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("attendance")}
            className={`px-5 py-2 rounded-xl font-medium transition ${
              activeTab === "attendance"
                ? "bg-zinc-800 text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Mark attendance
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 space-y-6">
            {activeTab === "register" ? (
              <>
                <div>
                  <h2 className="text-2xl font-semibold mb-2">
                    Facial registration
                  </h2>
                  <p className="text-zinc-400">
                    Upload a clear front-facing photo or capture one with your
                    camera. Re-registering replaces your previous face data.
                  </p>
                </div>

                <input
                  type="file"
                  accept="image/*"
                  className="block w-full text-sm text-zinc-300 file:mr-4 file:py-3 file:px-5 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-blue-600 file:text-white"
                  onChange={(e) => {
                    if (e.target.files?.[0]) {
                      setRegisterImage(e.target.files[0]);
                    }
                  }}
                />

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleRegisterFromFile}
                    disabled={loading}
                    className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 transition px-6 py-3 rounded-2xl font-semibold"
                  >
                    {loading ? "Working…" : "Register from file"}
                  </button>
                  <button
                    type="button"
                    onClick={handleRegisterFromCamera}
                    disabled={loading || !cameraOn}
                    className="bg-zinc-700 hover:bg-zinc-600 disabled:opacity-50 transition px-6 py-3 rounded-2xl font-semibold"
                  >
                    Register from camera
                  </button>
                </div>
              </>
            ) : (
              <>
                <div>
                  <h2 className="text-2xl font-semibold mb-2">
                    Mark attendance
                  </h2>
                  <p className="text-zinc-400">
                    Turn on the camera and submit when your face is centered.
                    Attendance only works while the admin session is active.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleMarkAttendance}
                  disabled={
                    loading ||
                    !cameraOn ||
                    !meta?.registered ||
                    !meta?.attendance_active ||
                    meta?.already_marked
                  }
                  className="bg-green-600 hover:bg-green-500 disabled:opacity-40 disabled:cursor-not-allowed transition px-8 py-4 rounded-2xl font-semibold text-lg w-full sm:w-auto"
                >
                  {loading ? "Verifying…" : "Mark attendance"}
                </button>

                {!meta?.registered && (
                  <p className="text-amber-400 text-sm">
                    Register your face first (Register face tab).
                  </p>
                )}
                {meta?.registered && !meta?.attendance_active && (
                  <p className="text-amber-400 text-sm">
                    Waiting for instructor to start attendance on the admin
                    page.
                  </p>
                )}
              </>
            )}
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl font-semibold">Camera</h2>
              <button
                type="button"
                onClick={() => setCameraOn((on) => !on)}
                className="bg-zinc-700 hover:bg-zinc-600 transition px-5 py-2 rounded-xl font-medium text-sm"
              >
                {cameraOn ? "Turn off" : "Turn on camera"}
              </button>
            </div>

            {cameraOn ? (
              <Webcam
                ref={webcamRef}
                screenshotFormat="image/jpeg"
                className="rounded-3xl w-full border border-zinc-700"
                videoConstraints={{ facingMode: "user" }}
              />
            ) : (
              <div className="w-full h-[320px] bg-zinc-950 border border-zinc-800 rounded-3xl flex items-center justify-center text-zinc-500">
                Camera off
              </div>
            )}
          </div>
        </div>

        {status && (
          <div
            className={`w-fit px-8 py-5 rounded-2xl text-lg font-semibold border ${
              successStatus
                ? "bg-green-600/20 text-green-400 border-green-500"
                : "bg-red-600/20 text-red-400 border-red-500"
            }`}
          >
            {status}
          </div>
        )}

        {(similarity !== null || spoofConfidence !== null) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {similarity !== null && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
                <h3 className="text-zinc-400 text-sm mb-2">Similarity</h3>
                <p className="text-3xl font-bold">{similarity.toFixed(4)}</p>
              </div>
            )}
            {spoofConfidence !== null && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
                <h3 className="text-zinc-400 text-sm mb-2">
                  Liveness confidence
                </h3>
                <p className="text-3xl font-bold">
                  {spoofConfidence.toFixed(4)}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
