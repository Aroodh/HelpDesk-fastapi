
const API_BASE_URL = "https://helpdesk-fastapi-1.onrender.com";

// Get saved login information
const token = sessionStorage.getItem("access_token");
const userRole = sessionStorage.getItem("user_role");

// Protect the dashboard
if (!token || userRole !== "customer") {
    window.location.href = "../login.html";
}

// HTML elements
const ticketTableBody = document.getElementById("ticketTableBody");
const loadingMessage = document.getElementById("loadingMessage");
const errorMessage = document.getElementById("errorMessage");
const emptyMessage = document.getElementById("emptyMessage");

const createSection = document.getElementById("createTicket");
const createForm = document.getElementById("createTicketForm");
const createMessage = document.getElementById("createMessage");

let allTickets = [];

// Common API headers
function getHeaders() {
    return {
        "Authorization": `Bearer ${token}`
    };
}

// Handle API errors properly
function getErrorMessage(data) {
    if (!data || !data.detail) {
        return data?.message || "Something went wrong. Please try again.";
    }

    if (typeof data.detail === "string") {
        return data.detail;
    }

    if (Array.isArray(data.detail)) {
        return data.detail.map(error => {
            const field = error.loc
                ? error.loc.join(" → ")
                : "Field";

            return `${field}: ${error.msg || "Invalid value"}`;
        }).join("\n");
    }

    return JSON.stringify(data.detail);
}

// Safely read JSON responses
async function readResponse(response) {
    const text = await response.text();

    if (!text) {
        return {};
    }

    try {
        return JSON.parse(text);
    } catch {
        throw new Error("Server returned an invalid response.");
    }
}

// Load customer profile
async function loadProfile() {
    try {
        const response = await fetch(
            `${API_BASE_URL}/auth/me`,
            {
                headers: getHeaders()
            }
        );

        if (response.status === 401 || response.status === 403) {
            sessionStorage.clear();
            window.location.href = "../login.html";
            return;
        }

        if (!response.ok) {
            throw new Error("Unable to load profile");
        }

        const user = await readResponse(response);

        document.getElementById("customerEmail").textContent =
            user.email || "Customer";

    } catch (error) {
        console.error("Profile error:", error);
    }
}

// Load customer tickets
async function loadTickets() {
    loadingMessage.textContent = "Loading tickets...";
    errorMessage.textContent = "";

    try {
        const response = await fetch(
            `${API_BASE_URL}/tickets`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );

        if (response.status === 401 || response.status === 403) {
            sessionStorage.clear();
            window.location.href = "../login.html";
            return;
        }

        if (!response.ok) {
            const data = await readResponse(response);
            throw new Error(getErrorMessage(data));
        }

        const data = await readResponse(response);

        if (!Array.isArray(data)) {
            throw new Error("Unexpected ticket response format");
        }

        allTickets = data;

        updateStatistics();
        displayTickets(allTickets);

        loadingMessage.textContent = "";

    } catch (error) {
        loadingMessage.textContent = "";
        errorMessage.textContent = error.message;

        console.error("Ticket error:", error);
    }
}

// Update dashboard statistics
function updateStatistics() {
    const total = allTickets.length;

    const open = allTickets.filter(
        ticket => ticket.status === "open"
    ).length;

    const inProgress = allTickets.filter(
        ticket => ticket.status === "in_progress"
    ).length;

    const resolved = allTickets.filter(
        ticket => ticket.status === "resolved"
    ).length;

    document.getElementById("totalTickets").textContent = total;
    document.getElementById("openTickets").textContent = open;
    document.getElementById("progressTickets").textContent = inProgress;
    document.getElementById("resolvedTickets").textContent = resolved;
}

// Display tickets in table
function displayTickets(tickets) {
    ticketTableBody.replaceChildren();

    emptyMessage.hidden = tickets.length !== 0;

    tickets.forEach(ticket => {
        const row = document.createElement("tr");

        const values = [
            `#${ticket.id}`,
            ticket.title,
            ticket.priority,
            ticket.status,
            ticket.created_at
                ? new Date(ticket.created_at).toLocaleDateString()
                : "-"
        ];

        values.forEach((value, index) => {
            const cell = document.createElement("td");

            if (index === 3) {
                const status = document.createElement("span");

                status.className = `status status-${ticket.status}`;
                status.textContent = ticket.status.replace("_", " ");

                cell.appendChild(status);
            } else {
                cell.textContent = value ?? "-";
            }

            row.appendChild(cell);
        });

        // Action buttons
        const actionCell = document.createElement("td");

        // View ticket button
        const viewButton = document.createElement("button");

        viewButton.textContent = "View";
        viewButton.className = "view-btn";

        viewButton.addEventListener("click", () => {
            window.location.href =
                `ticket-details.html?id=${ticket.id}`;
        });

        actionCell.appendChild(viewButton);

        // Delete button: only own open and unassigned tickets
        if (
            ticket.status === "open" &&
            ticket.assigned_to_id == null
        ) {
            const deleteButton = document.createElement("button");

            deleteButton.textContent = "Delete";
            deleteButton.className = "delete-btn";

            deleteButton.addEventListener("click", () => {
                deleteTicket(ticket.id);
            });

            actionCell.appendChild(deleteButton);
        }

        row.appendChild(actionCell);
        ticketTableBody.appendChild(row);
    });
}

// Delete ticket
async function deleteTicket(ticketId) {
    const confirmed = confirm(
        `Are you sure you want to delete ticket #${ticketId}?`
    );

    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}/tickets/${ticketId}`,
            {
                method: "DELETE",
                headers: getHeaders()
            }
        );

        const data = await readResponse(response);

        if (!response.ok) {
            throw new Error(getErrorMessage(data));
        }

        alert(data.message || "Ticket deleted successfully!");

        // Reload tickets and statistics
        await loadTickets();

    } catch (error) {
        console.error("Delete ticket error:", error);
        alert(error.message);
    }
}

// Search tickets
document.getElementById("searchInput").addEventListener(
    "input",
    function () {
        const searchText = this.value.toLowerCase();

        const filteredTickets = allTickets.filter(ticket =>
            String(ticket.id).includes(searchText) ||
            (ticket.title || "").toLowerCase().includes(searchText) ||
            (ticket.status || "").toLowerCase().includes(searchText)
        );

        displayTickets(filteredTickets);
    }
);

// Open create ticket form
document.getElementById("openCreateForm").addEventListener(
    "click",
    function () {
        createSection.hidden = false;

        createSection.scrollIntoView({
            behavior: "smooth"
        });
    }
);

// Cancel create ticket form
document.getElementById("cancelCreateForm").addEventListener(
    "click",
    function () {
        createForm.reset();
        createSection.hidden = true;
        createMessage.textContent = "";
    }
);

// Create a new ticket
createForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    createMessage.textContent = "Submitting ticket...";
    createMessage.style.color = "#333";

    const ticketData = {
        title: document.getElementById("title").value.trim(),
        description: document.getElementById("description").value.trim(),
        category: document.getElementById("category").value,
        priority: document.getElementById("priority").value
    };

    try {
        const response = await fetch(
            `${API_BASE_URL}/tickets`,
            {
                method: "POST",
                headers: {
                    ...getHeaders(),
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(ticketData)
            }
        );

        const data = await readResponse(response);

        if (!response.ok) {
            throw new Error(getErrorMessage(data));
        }

        createMessage.textContent = "Ticket created successfully!";
        createMessage.style.color = "green";

        createForm.reset();

        await loadTickets();

        setTimeout(() => {
            createSection.hidden = true;
            createMessage.textContent = "";
        }, 1200);

    } catch (error) {
        createMessage.textContent = error.message;
        createMessage.style.color = "red";

        console.error("Create ticket error:", error);
    }
});

// Logout
document.getElementById("logoutBtn").addEventListener(
    "click",
    function () {
        sessionStorage.clear();
        window.location.href = "../login.html";
    }
);

// Initialize dashboard
async function initializeDashboard() {
    await loadProfile();
    await loadTickets();
}

initializeDashboard();
