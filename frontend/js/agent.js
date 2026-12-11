const API_BASE_URL = "https://helpdesk-fastapi-1.onrender.com";

const token = sessionStorage.getItem("access_token");
const role = sessionStorage.getItem("user_role");

if (!token || role !== "agent") {
    window.location.href = "../login.html";
}

async function loadTickets() {
    try {
        const response = await fetch(`${API_BASE_URL}/tickets`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error("Unable to load tickets");
        }

        const tickets = await response.json();

        if (!Array.isArray(tickets)) {
            throw new Error("Unexpected ticket response format");
        }

        displayTickets(tickets);
        updateStatistics(tickets);

    } catch (error) {
        document.getElementById("ticketList").textContent = error.message;
    }
}

function updateStatistics(tickets) {
    document.getElementById("totalTickets").textContent = tickets.length;

    document.getElementById("openTickets").textContent =
        tickets.filter(t => t.status === "open").length;

    document.getElementById("progressTickets").textContent =
        tickets.filter(t => t.status === "in_progress").length;

    document.getElementById("resolvedTickets").textContent =
        tickets.filter(t => t.status === "resolved").length;
}

function displayTickets(tickets) {
    const container = document.getElementById("ticketList");
    container.innerHTML = "";

    if (tickets.length === 0) {
        container.textContent = "No tickets assigned to you.";
        return;
    }

    tickets.forEach(ticket => {
        const card = document.createElement("div");
        card.className = "ticket-card";

        const title = document.createElement("h3");
        title.textContent = ticket.title;

        const description = document.createElement("p");
        description.textContent = ticket.description;

        const details = document.createElement("p");
        details.textContent =
            `Priority: ${ticket.priority} | Status: ${ticket.status}`;

        const button = document.createElement("button");
        button.textContent = "Open Ticket";

        button.addEventListener("click", () => {
            window.location.href =
                `ticket-details.html?id=${encodeURIComponent(ticket.id)}`;
        });

        card.append(title, description, details, button);
        container.appendChild(card);
    });
}

function logout() {
    sessionStorage.clear();
    window.location.href = "../login.html";
}

loadTickets();