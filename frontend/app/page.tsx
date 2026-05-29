"use client";

import { useEffect, useRef, useState } from "react";

import Webcam from "react-webcam";
import axios from "axios";

export default function Home() {
  const webcamRef = useRef<Webcam>(null);

  const [image, setImage] =
    useState<File | null>(null);

  const [name, setName] = useState("");

  const [status, setStatus] = useState("");

  const [similarity, setSimilarity] =
    useState<number | null>(null);

  const [spoofConfidence, setSpoofConfidence] =
    useState<number | null>(null);

  const [detectedPerson, setDetectedPerson] =
    useState("");

  const [cameraOn, setCameraOn] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [registeredUsers, setRegisteredUsers] =
    useState<string[]>([]);

  const registerFace = async () => {
    if (!image || !name) {
      setStatus("Enter name and upload image");
      return;
    }

    setLoading(true);

    const formData = new FormData();

    formData.append("name", name);

    formData.append("file", image);

    try {
      const response = await axios.post(
        "http://127.0.0.1:8000/register-face",
        formData
      );

      setStatus(response.data.message);

      setRegisteredUsers((prev) => [
        ...prev,
        name,
      ]);

      setName("");

      setImage(null);
    } catch (error) {
      console.error(error);

      setStatus("Registration failed");
    }

    setLoading(false);
  };

  const startCamera = () => {
    setCameraOn(true);
  };

  const verifyFace = async () => {
    if (!cameraOn) return;

    if (!webcamRef.current) return;

    const screenshot =
      webcamRef.current.getScreenshot();

    if (!screenshot) return;

    const blob = await fetch(
      screenshot
    ).then((res) => res.blob());

    const formData = new FormData();

    formData.append(
      "file",
      blob,
      "webcam.jpg"
    );

    try {
      const response = await axios.post(
        "http://127.0.0.1:8000/verify-face",
        formData
      );

      if (
        response.data.message ===
        "Spoof attack detected"
      ) {
        setStatus("Spoof Attack Detected");

        setSpoofConfidence(
          response.data.spoof_confidence
        );

        setSimilarity(null);

        setDetectedPerson("");

        return;
      }

      if (response.data.verified) {
        setStatus("Identity Verified");

        setDetectedPerson(
          response.data.person
        );
      } else {
        setStatus(
          "Identity Verification Failed"
        );

        setDetectedPerson("Unknown");
      }

      setSimilarity(
        response.data.similarity
      );

      setSpoofConfidence(
        response.data.spoof_confidence
      );
    } catch (error) {
      console.error(error);

      setStatus("Verification failed");
    }
  };

  useEffect(() => {
    if (!cameraOn) return;

    const interval = setInterval(() => {
      verifyFace();
    }, 3000);

    return () => clearInterval(interval);
  }, [cameraOn]);

  return (
    <main className="min-h-screen bg-black text-white px-6 py-10">
      <div className="max-w-7xl mx-auto">

        <div className="mb-12">
          <h1 className="text-5xl font-bold mb-3">
            AI Proctoring System
          </h1>

          <p className="text-zinc-400 text-lg">
            Multi-person identity
            verification with anti-spoofing
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 space-y-6">

            <div>
              <h2 className="text-3xl font-semibold mb-2">
                Register User
              </h2>

              <p className="text-zinc-400">
                Add multiple users into
                verification system
              </p>
            </div>

            <input
              type="text"
              placeholder="Enter user name"
              value={name}
              onChange={(e) =>
                setName(e.target.value)
              }
              className="w-full bg-zinc-800 border border-zinc-700 rounded-2xl px-5 py-4 outline-none"
            />

            <input
              type="file"
              accept="image/*"
              className="block w-full text-sm text-zinc-300
              file:mr-4 file:py-3 file:px-5
              file:rounded-xl file:border-0
              file:text-sm file:font-semibold
              file:bg-blue-600 file:text-white"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  setImage(
                    e.target.files[0]
                  );
                }
              }}
            />

            <div className="flex gap-4 flex-wrap">

              <button
                onClick={registerFace}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-500 transition px-6 py-3 rounded-2xl font-semibold"
              >
                {loading
                  ? "Registering..."
                  : "Register User"}
              </button>

              <button
                onClick={startCamera}
                className="bg-green-600 hover:bg-green-500 transition px-6 py-3 rounded-2xl font-semibold"
              >
                Start Verification
              </button>

            </div>

            <div>
              <h3 className="text-xl font-semibold mb-3">
                Registered Users
              </h3>

              <div className="flex flex-wrap gap-3">

                {registeredUsers.map(
                  (user, index) => (
                    <div
                      key={index}
                      className="bg-zinc-800 px-4 py-2 rounded-xl"
                    >
                      {user}
                    </div>
                  )
                )}

              </div>
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 space-y-6">

            <div>
              <h2 className="text-3xl font-semibold mb-2">
                Live Verification
              </h2>

              <p className="text-zinc-400">
                Real-time identity
                recognition and spoof
                detection
              </p>
            </div>

            {cameraOn ? (
              <Webcam
                ref={webcamRef}
                screenshotFormat="image/jpeg"
                className="rounded-3xl w-full border border-zinc-700"
              />
            ) : (
              <div className="w-full h-[420px] bg-zinc-950 border border-zinc-800 rounded-3xl flex items-center justify-center text-zinc-500 text-lg">
                Camera not started
              </div>
            )}
          </div>
        </div>

        {status && (
          <div
            className={`mt-10 w-fit px-8 py-5 rounded-2xl text-lg font-semibold border ${
              status ===
                "Identity Verified" ||
              status.includes(
                "registered successfully"
              )
                ? "bg-green-600/20 text-green-400 border-green-500"
                : "bg-red-600/20 text-red-400 border-red-500"
            }`}
          >
            {status}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">

          {detectedPerson && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
              <h3 className="text-zinc-400 text-sm mb-2">
                Detected User
              </h3>

              <div className="text-4xl font-bold">
                {detectedPerson}
              </div>
            </div>
          )}

          {typeof similarity ===
            "number" && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
              <h3 className="text-zinc-400 text-sm mb-2">
                Similarity Score
              </h3>

              <div className="text-4xl font-bold">
                {similarity.toFixed(4)}
              </div>
            </div>
          )}

          {typeof spoofConfidence ===
            "number" && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
              <h3 className="text-zinc-400 text-sm mb-2">
                Liveness Confidence
              </h3>

              <div className="text-4xl font-bold">
                {spoofConfidence.toFixed(
                  4
                )}
              </div>
            </div>
          )}

        </div>
      </div>
    </main>
  );
}