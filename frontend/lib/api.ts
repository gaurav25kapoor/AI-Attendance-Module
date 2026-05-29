import axios from "axios";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export const api = axios.create({
  baseURL: API_BASE_URL,
});

export type AttendanceStatus = {
  active: boolean;
  started_at: string | null;
  marked_count: number;
  marked_students: string[];
};

export async function startAttendance() {
  const { data } = await api.post<{
    success: boolean;
    message: string;
    started_at: string;
  }>("/attendance/start");
  return data;
}

export async function stopAttendance() {
  const { data } = await api.post<{
    success: boolean;
    message: string;
    marked_count?: number;
    marked_students?: string[];
  }>("/attendance/stop");
  return data;
}

export async function getAttendanceStatus() {
  const { data } = await api.get<AttendanceStatus>("/attendance/status");
  return data;
}

export async function registerFace(studentId: string, file: Blob | File) {
  const formData = new FormData();
  formData.append("name", studentId);
  formData.append("file", file, "face.jpg");
  const { data } = await api.post<{
    success: boolean;
    message: string;
    total_users?: number;
  }>("/register-face", formData);
  return data;
}

export async function markAttendance(studentId: string, file: Blob | File) {
  const formData = new FormData();
  formData.append("file", file, "webcam.jpg");
  const { data } = await api.post<{
    success: boolean;
    verified?: boolean;
    message: string;
    similarity?: number;
    spoof_confidence?: number;
    marked_at?: string;
  }>(`/students/${encodeURIComponent(studentId)}/mark-attendance`, formData);
  return data;
}

export async function getStudentStatus(studentId: string) {
  const { data } = await api.get<{
    student_id: string;
    registered: boolean;
    attendance_active: boolean;
    already_marked: boolean;
  }>(`/students/${encodeURIComponent(studentId)}/status`);
  return data;
}
