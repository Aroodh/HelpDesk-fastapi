
const API_BASE_URL = "https://helpdesk-fastapi-1.onrender.com";

const token = sessionStorage.getItem("access_token");
const role = sessionStorage.getItem("user_role");

if (!token || role !== "admin") {
    window.location.href = "../login.html";
}

let allUsers = [];

// 1. Load all users
async function loadUsers() {
    const userList = document.getElementById("userList");
    const errorMessage = document.getElementById("errorMessage");

    try {
        const response = await fetch(`${API_BASE_URL}/admin/users`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error("Unable to load users");
        }

        allUsers = await response.json();

        errorMessage.textContent = "";
        filterUsers();

    } catch (error) {
        console.error(error);
        errorMessage.textContent = error.message;
        userList.innerHTML = "";
    }
}

// 2. Display users with role dropdown
function displayUsers(users) {
    const userList = document.getElementById("userList");

    if (users.length === 0) {
        userList.innerHTML = "<p>No users found.</p>";
        return;
    }

    userList.innerHTML = users.map(user => `
        <div class="user-card">

            <div class="user-info">
                <h3>${escapeHTML(user.name)}</h3>
                <p>${escapeHTML(user.email)}</p>

                <span class="user-role">
                    ${escapeHTML(user.role)}
                </span>
            </div>

            <div class="user-actions">

                <strong>ID: ${Number(user.id)}</strong>

                <select id="role-${Number(user.id)}">
                    <option value="customer"
                        ${user.role === "customer" ? "selected" : ""}>
                        Customer
                    </option>

                    <option value="agent"
                        ${user.role === "agent" ? "selected" : ""}>
                        Agent
                    </option>

                    <option value="admin"
                        ${user.role === "admin" ? "selected" : ""}>
                        Admin
                    </option>
                </select>

                <button onclick="updateUserRole(${Number(user.id)})">
                    Update Role
                </button>

            </div>

        </div>
    `).join("");
}

// 3. Search and filter users
function filterUsers() {
    const search = document.getElementById("searchUser")
        .value.toLowerCase();

    const selectedRole = document.getElementById("roleFilter").value;

    const filteredUsers = allUsers.filter(user => {

        const matchesSearch =
            String(user.name ?? "").toLowerCase().includes(search) ||
            String(user.email ?? "").toLowerCase().includes(search);

        const matchesRole =
            selectedRole === "all" || user.role === selectedRole;

        return matchesSearch && matchesRole;
    });

    displayUsers(filteredUsers);
}

// 4. Update user role
async function updateUserRole(userId) {

    const roleSelect = document.getElementById(`role-${userId}`);
    const newRole = roleSelect.value;

    const user = allUsers.find(u => Number(u.id) === Number(userId));

    if (!user || user.role === newRole) {
        alert("Please select a different role.");
        return;
    }

    const confirmed = confirm(
        `Change ${user.name}'s role from ${user.role} to ${newRole}?`
    );

    if (!confirmed) return;

    try {
        const response = await fetch(
            `${API_BASE_URL}/admin/users/${userId}/role`,
            {
                method: "PATCH",

                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },

                body: JSON.stringify({
                    role: newRole
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.detail || "Role update failed");
        }

        alert("User role updated successfully!");

        await loadUsers();

    } catch (error) {
        console.error(error);
        alert(error.message);
    }
}

// 5. Prevent HTML injection
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// 6. Logout
function logout() {
    sessionStorage.clear();
    window.location.href = "../login.html";
}

// 7. Event listeners
document.getElementById("searchUser")
    .addEventListener("input", filterUsers);

document.getElementById("roleFilter")
    .addEventListener("change", filterUsers);

// 8. Initialize
loadUsers();
