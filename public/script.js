
// API endpoint
const API_URL = "/api/students";

// DOM elements
const form = document.getElementById("studentForm");
const table = document.getElementById("studentTable");
const message = document.getElementById("message");
const search = document.getElementById("search");
const submitBtn = document.getElementById("submitBtn");
const cancelBtn = document.getElementById("cancelBtn");
const clearBtn = document.getElementById("clearBtn");
const refreshBtn = document.getElementById("refreshBtn");

let students = [];
let messageTimer;

// Display success and error messages
function showMessage(text, type = "success") {
    clearTimeout(messageTimer);

    message.textContent = text;
    message.className = type;

    messageTimer = setTimeout(() => {
        message.textContent = "";
        message.className = "";
    }, 5000);
}

// Common API request function
async function apiRequest(url, options = {}) {
    const response = await fetch(url, options);

    const result = await response.json().catch(() => {
        throw new Error("Invalid response from server.");
    });

    if (!response.ok || result.success === false) {
        throw new Error(result.message || "Request failed.");
    }

    return result;
}

// Check MongoDB connection
async function checkHealth() {
    const status = document.getElementById("dbStatus");

    try {
        await apiRequest("/api/health");

        status.textContent = "Database Connected";
        status.className = "status online";

    } catch (error) {
        status.textContent = "Database Offline";
        status.className = "status offline";
    }
}

// GET: Retrieve all student records
async function loadStudents() {
    try {
        const result = await apiRequest(API_URL);

        students = result.data;

        document.getElementById("totalStudents")
            .textContent = students.length;

        filterStudents();

    } catch (error) {
        students = [];

        document.getElementById("totalStudents")
            .textContent = "—";

        showMessage(error.message, "error");
        showEmptyRow("Unable to load student records.");
    }
}

// Display empty table
function showEmptyRow(text) {
    table.replaceChildren();

    const row = table.insertRow();
    const cell = row.insertCell();

    cell.colSpan = 9;
    cell.className = "empty";
    cell.textContent = text;
}

// Display students in the table
function displayStudents(records) {
    table.replaceChildren();

    if (records.length === 0) {
        showEmptyRow("No student records found.");
        return;
    }

    records.forEach((student, index) => {
        const row = table.insertRow();

        const values = [
            index + 1,
            student.name,
            student.prn,
            student.email,
            student.course,
            student.year,
            student.division,
            Number(student.cgpa).toFixed(2)
        ];

        values.forEach((value, index) => {
            const cell = row.insertCell();
            cell.textContent = value;

            if (index === 7) {
                cell.className = "cgpa";
            }
        });

        // Action buttons
        const actionCell = row.insertCell();
        const actions = document.createElement("div");

        actions.className = "action-buttons";

        const editBtn = document.createElement("button");
        editBtn.textContent = "Edit";
        editBtn.className = "btn edit";
        editBtn.onclick = () => editStudent(student._id);

        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "Delete";
        deleteBtn.className = "btn delete";
        deleteBtn.onclick = () => deleteStudent(student._id);

        actions.append(editBtn, deleteBtn);
        actionCell.appendChild(actions);
    });
}

// Get student information from form
function getFormData() {
    return {
        name: document.getElementById("name").value.trim(),
        prn: document.getElementById("prn").value.trim(),
        email: document.getElementById("email").value.trim(),
        course: document.getElementById("course").value,
        year: Number(document.getElementById("year").value),
        division: document.getElementById("division").value,
        cgpa: Number(document.getElementById("cgpa").value)
    };
}

// Validate student information
function validateStudent(student) {
    if (!student.name || !student.prn || !student.email ||
        !student.course || !student.division ||
        !document.getElementById("cgpa").value.trim()) {
        return "Please fill all required fields.";
    }

    if (!/^\d{12}$/.test(student.prn)) {
        return "PRN must contain exactly 12 digits.";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(student.email)) {
        return "Please enter a valid email address.";
    }

    if (![1, 2, 3, 4].includes(student.year)) {
        return "Academic year must be between 1 and 4.";
    }

    if (!Number.isFinite(student.cgpa) ||
        student.cgpa < 0 || student.cgpa > 10) {
        return "CGPA must be between 0 and 10.";
    }

    return null;
}

// POST and PUT: Create or update student
form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const id = document.getElementById("studentId").value;
    const student = getFormData();

    const validationError = validateStudent(student);

    if (validationError) {
        showMessage(validationError, "error");
        return;
    }

    const url = id ? `${API_URL}/${id}` : API_URL;
    const method = id ? "PUT" : "POST";

    submitBtn.disabled = true;
    submitBtn.textContent = id ? "Updating..." : "Adding...";

    try {
        const result = await apiRequest(url, {
            method: method,
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(student)
        });

        showMessage(result.message ||
            (id ? "Student updated successfully."
                : "Student created successfully."));

        resetForm();
        await loadStudents();

    } catch (error) {
        showMessage(error.message, "error");

    } finally {
        submitBtn.disabled = false;

        submitBtn.textContent =
            document.getElementById("studentId").value
                ? "Update Student"
                : "Add Student";
    }
});

// Set dropdown value
function setSelectValue(id, value) {
    const select = document.getElementById(id);
    const text = String(value);

    const exists = Array.from(select.options)
        .some(option => option.value === text);

    if (!exists) {
        select.add(new Option(text, text));
    }

    select.value = text;
}

// GET by ID: Retrieve student for editing
async function editStudent(id) {
    try {
        const result = await apiRequest(`${API_URL}/${id}`);
        const student = result.data;

        document.getElementById("studentId").value = student._id;
        document.getElementById("name").value = student.name;
        document.getElementById("prn").value = student.prn;
        document.getElementById("email").value = student.email;
        document.getElementById("cgpa").value = student.cgpa;

        setSelectValue("course", student.course);
        setSelectValue("year", student.year);
        setSelectValue("division", student.division);

        document.getElementById("formTitle")
            .textContent = "Edit Student";

        submitBtn.textContent = "Update Student";
        cancelBtn.hidden = false;

        form.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

    } catch (error) {
        showMessage(error.message, "error");
    }
}

// DELETE: Remove student
async function deleteStudent(id) {
    const confirmed = confirm(
        "Are you sure you want to delete this student?"
    );

    if (!confirmed) return;

    try {
        const result = await apiRequest(`${API_URL}/${id}`, {
            method: "DELETE"
        });

        showMessage(result.message ||
            "Student deleted successfully.");

        if (document.getElementById("studentId").value === id) {
            resetForm();
        }

        await loadStudents();

    } catch (error) {
        showMessage(error.message, "error");
    }
}

// Search students
function filterStudents() {
    const keyword = search.value.toLowerCase().trim();

    const filtered = students.filter(student => {
        return [
            student.name,
            student.prn,
            student.email,
            student.course,
            student.year,
            student.division,
            student.cgpa
        ].some(value =>
            String(value).toLowerCase().includes(keyword)
        );
    });

    displayStudents(filtered);
}

search.addEventListener("input", filterStudents);

// Reset student form
function resetForm() {
    form.reset();

    document.getElementById("studentId").value = "";

    document.getElementById("formTitle")
        .textContent = "Add New Student";

    submitBtn.textContent = "Add Student";
    cancelBtn.hidden = true;
}

// Cancel editing
cancelBtn.addEventListener("click", resetForm);

// Clear form
clearBtn.addEventListener("click", (event) => {
    event.preventDefault();
    resetForm();
});

// Refresh student records
refreshBtn.addEventListener("click", () => {
    checkHealth();
    loadStudents();
});

// Initialize application
checkHealth();
loadStudents();
