
const API_BASE_URL = "https://helpdesk-fastapi-1.onrender.com";

const token = sessionStorage.getItem("access_token");

let allNotifications = [];

if (!token) {
    window.location.href = "login.html";
}

// 1. Load notifications
async function loadNotifications() {
    const notificationList =
        document.getElementById("notificationList");

    const errorMessage =
        document.getElementById("errorMessage");

    try {
        const response = await fetch(
            `${API_BASE_URL}/notifications/`,
            {
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error("Unable to load notifications");
        }

        allNotifications = await response.json();

        errorMessage.textContent = "";

        displayNotifications();

    } catch (error) {
        console.error(error);
        errorMessage.textContent = error.message;
        notificationList.innerHTML = "";
    }
}

// 2. Display notifications
function displayNotifications() {
    const notificationList =
        document.getElementById("notificationList");

    const total = allNotifications.length;

    const unread = allNotifications.filter(
        notification => !notification.is_read
    ).length;

    document.getElementById("totalNotifications").textContent =
        `Total: ${total}`;

    document.getElementById("unreadNotifications").textContent =
        `Unread: ${unread}`;

    document.getElementById("markAllButton").disabled =
        unread === 0;

    if (total === 0) {
        notificationList.innerHTML =
            "<p>No notifications available.</p>";
        return;
    }

    notificationList.innerHTML = allNotifications.map(notification => `
        <div class="notification-card
            ${notification.is_read ? "" : "unread"}">

            <div class="notification-content">

                <h3>${escapeHTML(notification.title)}</h3>

                <p>${escapeHTML(notification.message)}</p>

                <small>
                    ${formatDate(notification.created_at)}
                </small>

            </div>

            <div>
                ${
                    notification.is_read
                    ? '<span class="read-label">Read</span>'
                    : `<button onclick="markAsRead(${Number(notification.id)})">
                        Mark as Read
                       </button>`
                }
            </div>

        </div>
    `).join("");
}

// 3. Mark individual notification as read
async function markAsRead(notificationId) {
    try {
        const response = await fetch(
            `${API_BASE_URL}/notifications/${notificationId}/read`,
            {
                method: "PATCH",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.detail || "Unable to update notification");
        }

        await loadNotifications();

    } catch (error) {
        alert(error.message);
    }
}

// 4. Mark all notifications as read
async function markAllAsRead() {
    try {
        const response = await fetch(
            `${API_BASE_URL}/notifications/read-all`,
            {
                method: "PATCH",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.detail || "Unable to update notifications");
        }

        await loadNotifications();

    } catch (error) {
        alert(error.message);
    }
}

// 5. Format notification date
function formatDate(date) {
    if (!date) return "";

    return new Date(date).toLocaleString();
}

// 6. Prevent HTML injection
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// 7. Navigation
function goBack() {
    const role = sessionStorage.getItem("user_role");

    if (role === "admin") {
        window.location.href = "admin/dashboard.html";
    } else if (role === "agent") {
        window.location.href = "agent/dashboard.html";
    } else {
        window.location.href = "customer/dashboard.html";
    }
}

function logout() {
    sessionStorage.clear();
    window.location.href = "login.html";
}

// 8. Initialize
loadNotifications();
