
const API_BASE_URL = "https://helpdesk-fastapi-1.onrender.com";

const token = sessionStorage.getItem("access_token");
const role = sessionStorage.getItem("user_role");

if (!token || role !== "admin") {
    window.location.href = "../login.html";
}

let allTickets = [];
let allAgents = [];

// ==================================
// 1. LOAD ALL AGENTS
// ==================================

async function loadAgents() {
    try {
        const response = await fetch(`${API_BASE_URL}/admin/agents`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error("Unable to load agents");
        }

        allAgents = await response.json();

        console.log("Agents loaded:", allAgents);

    } catch (error) {
        console.error("Agent loading error:", error);

        document.getElementById("errorMessage").textContent =
            error.message;
    }
}

// ==================================
// 2. LOAD ALL TICKETS
// ==================================

async function loadTickets() {
    const ticketList = document.getElementById("ticketList");
    const errorMessage = document.getElementById("errorMessage");

    ticketList.textContent = "Loading tickets...";
    errorMessage.textContent = "";

    try {
        const response = await fetch(`${API_BASE_URL}/tickets`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!response.ok) {
            const data = await response.json();
            throw new Error(data.detail || "Unable to fetch tickets");
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
            throw new Error("Unexpected ticket response format");
        }

        allTickets = data;

        updateStatistics(allTickets);
        filterTickets();

    } catch (error) {
        ticketList.textContent = "";
        errorMessage.textContent = error.message;
    }
}

// ==================================
// 3. UPDATE STATISTICS
// ==================================

function updateStatistics(tickets) {

    document.getElementById("totalTickets").textContent =
        tickets.length;

    document.getElementById("openTickets").textContent =
        tickets.filter(t => t.status === "open").length;

    document.getElementById("progressTickets").textContent =
        tickets.filter(t => t.status === "in_progress").length;

    document.getElementById("resolvedTickets").textContent =
        tickets.filter(t => t.status === "resolved").length;
}

// ==================================
// 4. FILTER TICKETS
// ==================================

function filterTickets() {

    const search = document
        .getElementById("searchTicket")
        .value.toLowerCase();

    const status = document
        .getElementById("statusFilter")
        .value;

    const filtered = allTickets.filter(ticket => {

        const matchesSearch =
            (ticket.title || "").toLowerCase().includes(search) ||
            (ticket.description || "").toLowerCase().includes(search);

        const matchesStatus =
            !status || ticket.status === status;

        return matchesSearch && matchesStatus;
    });

    displayTickets(filtered);
}

// ==================================
// 5. DELETE TICKET
// ==================================

async function deleteTicket(ticketId, deleteButton, result) {

    const confirmed = confirm(
        `Are you sure you want to delete ticket #${ticketId}?`
    );

    if (!confirmed) {
        return;
    }

    try {

        deleteButton.disabled = true;
        result.textContent = "Deleting ticket...";
        result.style.color = "blue";

        const response = await fetch(
            `${API_BASE_URL}/tickets/${ticketId}`,
            {
                method: "DELETE",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail || "Unable to delete ticket"
            );
        }

        result.textContent =
            data.message || "Ticket deleted successfully!";

        result.style.color = "green";

        // Refresh tickets and statistics
        await loadTickets();

    } catch (error) {

        result.textContent = error.message;
        result.style.color = "red";

        console.error("Delete ticket error:", error);

    } finally {

        deleteButton.disabled = false;
    }
}

// ==================================
// 6. DISPLAY TICKETS
// ==================================

function displayTickets(tickets) {

    const container = document.getElementById("ticketList");

    container.innerHTML = "";

    if (tickets.length === 0) {
        container.textContent = "No tickets found.";
        return;
    }

    tickets.forEach(ticket => {

        const card = document.createElement("div");
        card.className = "admin-ticket-card";

        const title = document.createElement("h3");
        title.textContent = ticket.title;

        const description = document.createElement("p");
        description.textContent = ticket.description;

        const priority = document.createElement("p");
        priority.textContent = `Priority: ${ticket.priority}`;

        const status = document.createElement("p");
        status.textContent = `Status: ${ticket.status}`;

        const assigned = document.createElement("p");
        assigned.textContent =
            `Assigned Agent ID: ${ticket.assigned_to_id ?? "Not assigned"}`;

        // AGENT DROPDOWN

        const agentSelect = document.createElement("select");
        agentSelect.className = "agent-select";

        const defaultOption = document.createElement("option");
        defaultOption.value = "";
        defaultOption.textContent = "Select an agent";

        agentSelect.appendChild(defaultOption);

        allAgents.forEach(agent => {

            const option = document.createElement("option");

            option.value = agent.id;

            option.textContent =
                `${agent.name} (${agent.email})`;

            agentSelect.appendChild(option);
        });

        // Keep previously assigned agent selected

        if (ticket.assigned_to_id != null) {
            agentSelect.value = String(ticket.assigned_to_id);
        }

        // ASSIGN BUTTON

        const assignButton = document.createElement("button");
        assignButton.textContent = "Assign Agent";

        const result = document.createElement("p");

        assignButton.addEventListener("click", async () => {

            const selectedAgentId = agentSelect.value;

            if (!selectedAgentId) {
                result.textContent = "Please select an agent.";
                result.style.color = "red";
                return;
            }

            const agentId = Number(selectedAgentId);

            try {

                assignButton.disabled = true;
                result.textContent = "Assigning...";

                const response = await fetch(
                    `${API_BASE_URL}/tickets/${ticket.id}/assign`,
                    {
                        method: "POST",

                        headers: {
                            "Authorization": `Bearer ${token}`,
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify({
                            agent_id: agentId
                        })
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.detail || "Ticket assignment failed"
                    );
                }

                ticket.assigned_to_id = agentId;

                assigned.textContent =
                    `Assigned Agent ID: ${agentId}`;

                result.textContent =
                    "Agent assigned successfully!";

                result.style.color = "green";

            } catch (error) {

                result.textContent = error.message;
                result.style.color = "red";

            } finally {

                assignButton.disabled = false;
            }
        });

        // VIEW TICKET BUTTON

        const viewButton = document.createElement("button");
        viewButton.textContent = "View Ticket";

        viewButton.addEventListener("click", () => {

            window.location.href =
                `../agent/ticket-details.html?id=${encodeURIComponent(ticket.id)}`;
        });

        // DELETE BUTTON

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete Ticket";
        deleteButton.className = "delete-btn";

        deleteButton.addEventListener("click", () => {
            deleteTicket(ticket.id, deleteButton, result);
        });

        // ADD ELEMENTS TO CARD

        card.append(
            title,
            description,
            priority,
            status,
            assigned,
            agentSelect,
            assignButton,
            viewButton,
            deleteButton,
            result
        );

        container.appendChild(card);
    });
}

// ==================================
// 7. LOGOUT
// ==================================

function logout() {

    sessionStorage.clear();

    window.location.href = "../login.html";
}

// ==================================
// 8. SEARCH AND FILTER EVENTS
// ==================================

document.getElementById("searchTicket")
    .addEventListener("input", filterTickets);

document.getElementById("statusFilter")
    .addEventListener("change", filterTickets);

// ==================================
// 9. INITIALIZE DASHBOARD
// ==================================

async function initializeDashboard() {

    await loadAgents();

    await loadTickets();
}

initializeDashboard();
