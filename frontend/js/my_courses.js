// WASTS: the courses a student has added.
// For now they are kept in this browser (localStorage), one list per student.
// Later this file is the only place to change when the database is connected.

const PREFIX = "wasts:my-courses:";

export function getMyCourses(studentNumber) {
  try {
    const raw = localStorage.getItem(PREFIX + studentNumber);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (error) {
    return [];
  }
}

// Returns true when the course was added, false when it was already there or could not be saved
export function addMyCourse(studentNumber, course) {
  const list = getMyCourses(studentNumber);

  if (list.some(function (c) { return c.code === course.code; })) {
    return false;
  }

  list.push({ code: course.code, name: course.name });

  try {
    localStorage.setItem(PREFIX + studentNumber, JSON.stringify(list));
    return true;
  } catch (error) {
    return false;
  }
}