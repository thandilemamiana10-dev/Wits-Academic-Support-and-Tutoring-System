import { Auth } from "./auth.js";
// WASTS: the courses a student has added, now stored in the database.

const API_BASE = "http://127.0.0.1:8000";

// Helper to get the token and set the headers
function getHeaders() {
  // Use the same token store as auth.js
  const token = Auth.getToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// 1. Get all courses for the logged-in student
export async function getMyCourses() {
  try {
    const res = await fetch(`${API_BASE}/api/courses/my`, {
      headers: getHeaders(),
    });
    if (!res.ok) return [];
    
    const rows = await res.json();
    
    // Map the database fields to the format the dashboard expects
    return rows.map((row) => ({
      id: row.id,
      code: row.course_code,
      name: row.course_title,
      currentMark: row.current_mark,  // <--- Must match this
      targetMark: row.target_mark  // The DB says course_title, dashboard expects name
    }));
  } catch (error) {
    console.error("Error fetching courses:", error);
    return [];
  }
}

// 2. Add a course
export async function addMyCourse(courseCode) {
  try {
    const res = await fetch(`${API_BASE}/api/courses/my`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ course_code: courseCode }),
    });
    
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail?.message || "Could not add course");
    }
    
    return true;
  } catch (error) {
    console.error("Error adding course:", error);
    return false;
  }
}

// 3. Remove a course (using the database ID)
export async function removeMyCourse(enrollmentId) {
  try {
    const res = await fetch(`${API_BASE}/api/courses/my/${enrollmentId}`, {
      method: "DELETE",
      headers: getHeaders(),
    });
    return res.ok;
  } catch (error) {
    console.error("Error removing course:", error);
    return false;
  }
}