import { Auth } from "./auth.js";

const API_BASE = "http://127.0.0.1:8000";
let enrollmentId = null;
let isReadOnly = false;

document.addEventListener("DOMContentLoaded", async function () {
    const student = await Auth.currentUser();
    if (!student) {
        window.location.href = "login.html";
        return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const courseCode = urlParams.get("code");
    enrollmentId = urlParams.get("id");

    const courseNameEl = document.getElementById("course-name");
    const crumbNameEl = document.getElementById("crumb-name");
    const courseCodeEl = document.getElementById("course-code-label");

    if (!courseCode) return;

    if (courseCodeEl) courseCodeEl.textContent = courseCode;

    // 1. Fetch course title from the search API
    try {
        const res = await fetch(`${API_BASE}/api/courses/search?q=${encodeURIComponent(courseCode)}&limit=1`);
        const data = await res.json();
        if (data.length > 0) {
            const name = data[0].name;
            courseNameEl.textContent = name;
            crumbNameEl.textContent = name;
            document.title = courseCode + " - " + name + " | WASTS";
        }
    } catch (error) {
        console.error("Error loading course title:", error);
    }

    // 2. Load saved marks and assessments
    if (enrollmentId) {
        await loadEnrollment(); 
        await loadAssessments();
    }
    
    setupCalculatorListeners();
    setupActionButtons();
    setReadOnly(true); // Start in read-only mode by default
});

// ==========================================
// DATABASE INTERACTION
// ==========================================

async function loadEnrollment() {
    const token = Auth.getToken();
    try {
        const res = await fetch(`${API_BASE}/api/courses/my`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
            const enrollments = await res.json();
            const currentEnrollment = enrollments.find(e => e.id == enrollmentId);
            
            if (currentEnrollment && currentEnrollment.target_mark !== null) {
                document.getElementById("target").value = currentEnrollment.target_mark;
            }
        }
    } catch (error) {
        console.error("Error loading enrollment details:", error);
    }
}

async function loadAssessments() {
    const token = Auth.getToken();
    try {
        const res = await fetch(`${API_BASE}/api/courses/${enrollmentId}/assessments`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        
        if (res.ok) {
            const assessments = await res.json();
            assessments.forEach(a => createRow(a.id, a.name, a.weight, a.mark));
            calculate();
        }
    } catch (error) {
        console.error("Error loading assessments:", error);
    }
}

async function createAssessmentInDB() {
    const token = Auth.getToken();
    try {
        const res = await fetch(`${API_BASE}/api/courses/${enrollmentId}/assessments`, {
            method: "POST",
            headers: { 
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ name: "New Assessment", weight: 0, mark: null })
        });
        if (res.ok) {
            const data = await res.json();
            return data.id;
        }
    } catch (error) {
        console.error("Error creating assessment:", error);
    }
    return null;
}

async function updateAssessmentInDB(id, name, weight, mark) {
    const token = Auth.getToken();
    try {
        await fetch(`${API_BASE}/api/courses/assessments/${id}`, {
            method: "PUT",
            headers: { 
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ name, weight, mark })
        });
    } catch (error) {
        console.error("Error updating assessment:", error);
    }
}

async function deleteAssessmentInDB(id) {
    const token = Auth.getToken();
    try {
        await fetch(`${API_BASE}/api/courses/assessments/${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` }
        });
    } catch (error) {
        console.error("Error deleting assessment:", error);
    }
}

// ==========================================
// UI & CALCULATOR LOGIC
// ==========================================

const rowsContainer = document.getElementById("assessment-rows");
const totalWeightOut = document.getElementById("total-weight");
const examWeightOut = document.getElementById("exam-weight");
const examWeightView = document.getElementById("exam-weight-view");
const weightMessage = document.getElementById("weight-message");
const earnedOut = document.getElementById("earned");
const availableOut = document.getElementById("available");
const neededOut = document.getElementById("needed");
const targetInput = document.getElementById("target");
const examMessage = document.getElementById("exam-message");

function calculate() {
    let totalWeight = 0;
    let earnedSoFar = 0;

    const rows = rowsContainer.querySelectorAll(".a-row:not(.a-head):not(.a-exam)");
    rows.forEach(row => {
        const weight = parseFloat(row.querySelector(".weight-input").value) || 0;
        const mark = parseFloat(row.querySelector(".mark-input").value) || 0;
        
        totalWeight += weight;
        earnedSoFar += (mark / 100) * weight;

        const countsForEl = row.querySelector(".a-counts");
        if (countsForEl) {
            if (weight > 0 && mark > 0) {
                countsForEl.textContent = ((weight / 100) * mark).toFixed(1) + "%";
            } else {
                countsForEl.textContent = "-";
            }
        }
    });

    const examWeight = 100 - totalWeight;
    totalWeightOut.textContent = totalWeight + "%";
    examWeightOut.textContent = examWeight + "%";
    if(examWeightView) examWeightView.textContent = examWeight + "%";

    const examCountsEl = document.getElementById("exam-counts");
    if (examCountsEl) examCountsEl.textContent = "-";

    if (totalWeight > 100) {
        totalWeightOut.parentElement.classList.add("over");
        weightMessage.textContent = "Total weighting cannot be more than 100%.";
        weightMessage.classList.add("warn");
        weightMessage.hidden = false;
    } else {
        totalWeightOut.parentElement.classList.remove("over");
        weightMessage.hidden = true;
    }

    earnedOut.textContent = earnedSoFar.toFixed(1) + "%";
    availableOut.textContent = examWeight + "%";

    const target = parseFloat(targetInput.value);
    
    if (!isNaN(target) && examWeight > 0) {
        const needed = ((target - earnedSoFar) / examWeight) * 100;
        if (needed <= 0) {
            neededOut.textContent = "0%";
            examMessage.textContent = "You've already secured your target mark!";
            examMessage.className = "message good";
        } else if (needed > 100) {
            neededOut.textContent = "Not possible";
            examMessage.textContent = "You would need over 100% in the exam to reach your target.";
            examMessage.className = "message warn";
        } else {
            neededOut.textContent = needed.toFixed(1) + "%";
            examMessage.textContent = "You need this mark in the exam to reach your target.";
            examMessage.className = "message";
        }
    } else {
        neededOut.textContent = "-";
        examMessage.textContent = "Enter your tests and a target to see what you need.";
        examMessage.className = "message";
    }
}

async function saveMarksToDatabase(currentMark, targetMark) {
    const token = Auth.getToken();
    if (!enrollmentId || !token) return;

    const curr = isNaN(currentMark) ? null : Math.round(currentMark);
    const targ = isNaN(targetMark) ? null : Math.round(targetMark);

    try {
        await fetch(`${API_BASE}/api/courses/${enrollmentId}/marks`, {
            method: "PUT",
            headers: { 
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ current_mark: curr, target_mark: targ })
        });
    } catch (error) {
        console.error("Failed to save marks to database:", error);
    }
}

function createRow(dbId = null, name = "", weight = "", mark = "") {
    const row = document.createElement("div");
    row.className = "a-row";
    
    if (dbId) row.dataset.dbId = dbId;

    row.innerHTML = `
        <div class="cell">
            <label class="cell-label">Assessment</label>
            <input type="text" class="name-input" placeholder="e.g. Test 1" value="${name}">
        </div>
        <div class="cell">
            <label class="cell-label">Weight (%)</label>
            <input type="number" class="weight-input" min="0" max="100" placeholder="0" value="${weight}">
        </div>
        <div class="cell">
            <label class="cell-label">Mark (%)</label>
            <input type="number" class="mark-input" min="0" max="100" placeholder="-" value="${mark}">
        </div>
        <div class="cell">
            <span class="cell-label">Counts for</span>
            <span class="a-counts">-</span>
        </div>
        <div class="cell">
            <button class="remove" type="button" aria-label="Remove assessment">×</button>
        </div>
    `;

    const nameInput = row.querySelector(".name-input");
    const weightInput = row.querySelector(".weight-input");
    const markInput = row.querySelector(".mark-input");

    row.querySelectorAll("input").forEach(input => {
        input.addEventListener("input", calculate);
    });

    row.querySelector(".remove").addEventListener("click", async () => {
        if (isReadOnly) return;
        const currentId = row.dataset.dbId;
        if (currentId) {
            await deleteAssessmentInDB(currentId);
        }
        row.remove();
        calculate();
    });

    if (isReadOnly) {
        row.querySelectorAll("input").forEach(i => i.setAttribute("readonly", true));
    }

    rowsContainer.appendChild(row);
    calculate();
}

function setupCalculatorListeners() {
    const addRowBtn = document.getElementById("add-row");
    if (addRowBtn) {
        addRowBtn.addEventListener("click", async () => {
            if (isReadOnly) return;
            const newId = await createAssessmentInDB();
            if (newId) {
                createRow(newId);
            }
        });
    }
    
    if (targetInput) {
        targetInput.addEventListener("input", calculate);
    }
}

// ==========================================
// EDIT / READ-ONLY LOGIC
// ==========================================

function setupActionButtons() {
    const editBtn = document.getElementById("edit-btn");
    const saveBtn = document.getElementById("save-btn");

    editBtn.addEventListener("click", () => {
        setReadOnly(false);
    });

    saveBtn.addEventListener("click", async () => {
        saveBtn.textContent = "Saving...";
        saveBtn.disabled = true;

        // 1. Save all assessment rows
        const rows = rowsContainer.querySelectorAll(".a-row:not(.a-head):not(.a-exam)");
        for (const row of rows) {
            const id = row.dataset.dbId;
            if (id) {
                const name = row.querySelector(".name-input").value || "New Assessment";
                const weight = parseFloat(row.querySelector(".weight-input").value) || 0;
                const mark = parseFloat(row.querySelector(".mark-input").value) || null;
                await updateAssessmentInDB(id, name, weight, mark);
            }
        }

        // 2. Grab the math and save it to the enrollment table
        let totalWeight = 0;
        let earnedSoFar = 0;
        rowsContainer.querySelectorAll(".a-row:not(.a-head):not(.a-exam)").forEach(row => {
            const weight = parseFloat(row.querySelector(".weight-input").value) || 0;
            const mark = parseFloat(row.querySelector(".mark-input").value) || 0;
            totalWeight += weight;
            earnedSoFar += (mark / 100) * weight;
        });
        
        const target = parseFloat(document.getElementById("target").value);
        await saveMarksToDatabase(earnedSoFar, target); // <--- Save it NOW

        // 3. Lock it!
        setReadOnly(true);
        saveBtn.textContent = "Save Changes & Lock";
        saveBtn.disabled = false;
    });
}

function setReadOnly(state) {
    isReadOnly = state;
    const courseBody = document.querySelector(".course-body");
    const editBtn = document.getElementById("edit-btn");
    const saveBtn = document.getElementById("save-btn");
    const targetInput = document.getElementById("target");
    const rowInputs = document.querySelectorAll("#assessment-rows input");

    if (state) {
        courseBody.classList.add("read-only");
        targetInput.setAttribute("readonly", true);
        saveBtn.style.display = "none";
        editBtn.style.display = "inline-block";
        
        rowInputs.forEach(input => input.setAttribute("readonly", true));
    } else {
        courseBody.classList.remove("read-only");
        targetInput.removeAttribute("readonly");
        saveBtn.style.display = "inline-block";
        editBtn.style.display = "none";
        
        rowInputs.forEach(input => input.removeAttribute("readonly"));
    }
}