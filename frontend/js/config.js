
const API_BASE_URL = "https://helpdesk-fastapi-1.onrender.com";

const API_TOKEN = sessionStorage.getItem("access_token");

const USER_ROLE = sessionStorage.getItem("user_role");

// Load unread notification count
async function loadUnreadCount() {
    const badge = document.getElementById("notificationBadge");

    if (!badge || !API_TOKEN) return;

    try {
        const response = await fetch(
            `${API_BASE_URL}/notifications/`,
            {
                headers: {
                    "Authorization": `Bearer ${API_TOKEN}`
                }
            }
        );

        if (!response.ok) {
            throw new Error("Unable to load notification count");
        }

        const notifications = await response.json();

        const unreadCount = notifications.filter(
            notification => !notification.is_read
        ).length;

        badge.textContent = unreadCount;
        badge.style.display = unreadCount > 0 ? "inline-flex" : "none";

    } catch (error) {
        console.error("Notification count error:", error);
    }
}

// Open notifications page
function openNotifications() {
    window.location.href = "../notifications.html";
}

// Initialize notification counter
function initializeNotifications() {
    loadUnreadCount();

    // Refresh every 15 seconds
    setInterval(loadUnreadCount, 15000);
}
