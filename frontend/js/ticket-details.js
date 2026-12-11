
const API_BASE_URL = "https://helpdesk-fastapi.onrender.com";

const token = sessionStorage.getItem("access_token");
const userId = Number(sessionStorage.getItem("user_id"));

const ticketId = new URLSearchParams(
    window.location.search
).get("id");

// ==========================================
// AUTHENTICATION CHECK
// ==========================================

if (!token || !ticketId || !/^\d+$/.test(ticketId)) {
    window.location.href = "../login.html";
}

const headers = {
    Authorization: `Bearer ${token}`
};

// ==========================================
// HTML ELEMENTS
// ==========================================

// CHAT ELEMENTS
const chatMessages = document.getElementById("chatMessages");
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const messageError = document.getElementById("messageError");
const connectionStatus = document.getElementById("connectionStatus");

// ATTACHMENT ELEMENTS
const attachmentForm = document.getElementById("attachmentForm");
const attachmentFile = document.getElementById("attachmentFile");
const attachmentMessage = document.getElementById("attachmentMessage");
const attachmentList = document.getElementById("attachmentList");
const uploadAttachmentBtn = document.getElementById("uploadAttachmentBtn");

let socket = null;

const displayedCommentIds = new Set();

const ALLOWED_TYPES = [
    "image/jpeg",
    "image/png",
    "application/pdf",
    "text/plain"
];

const MAX_FILE_SIZE = 5 * 1024 * 1024;


// ==========================================
// 1. LOAD TICKET DETAILS
// ==========================================

async function loadTicket() {

    const response = await fetch(
        `${API_BASE_URL}/tickets/${ticketId}`,
        { headers }
    );

    if (!response.ok) {
        throw new Error("Unable to load ticket details");
    }

    const ticket = await response.json();

    document.getElementById("ticketTitle").textContent =
        ticket.title;

    document.getElementById("ticketDescription").textContent =
        ticket.description;

    document.getElementById("ticketId").textContent =
        ticket.id;

    document.getElementById("ticketPriority").textContent =
        ticket.priority;

    const currentStatus =
        document.getElementById("ticketCurrentStatus");

    if (currentStatus) {
        currentStatus.textContent = ticket.status;
    }

    const statusElement =
        document.getElementById("ticketStatus");

    if (statusElement) {

        if (statusElement.tagName === "SELECT") {
            statusElement.value = ticket.status;
        } else {
            statusElement.textContent = ticket.status;
        }

    }
}


// ==========================================
// 2. DISPLAY CHAT MESSAGE
// ==========================================

function displayComment(comment) {

    if (!comment || comment.id == null) return;

    if (displayedCommentIds.has(comment.id)) return;

    displayedCommentIds.add(comment.id);

    const message = document.createElement("div");

    message.className =
        Number(comment.user_id) === userId
            ? "message mine"
            : "message";

    const text = document.createElement("div");

    text.textContent = comment.message;

    const time = document.createElement("small");

    time.textContent = comment.created_at
        ? new Date(comment.created_at).toLocaleString()
        : "";

    message.appendChild(text);
    message.appendChild(time);

    chatMessages.appendChild(message);

    chatMessages.scrollTop = chatMessages.scrollHeight;
}


// ==========================================
// 3. LOAD EXISTING COMMENTS
// ==========================================

async function loadComments() {

    const response = await fetch(
        `${API_BASE_URL}/tickets/${ticketId}/comments`,
        { headers }
    );

    if (!response.ok) {
        throw new Error("Unable to load comments");
    }

    const comments = await response.json();

    chatMessages.replaceChildren();

    displayedCommentIds.clear();

    if (comments.length === 0) {

        chatMessages.textContent =
            "No messages yet. Start the conversation!";

        return;
    }

    comments.forEach(displayComment);
}


// ==========================================
// 4. SEND COMMENT
// ==========================================

if (messageForm) {

    messageForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const message = messageInput.value.trim();

        if (!message) return;

        messageError.textContent = "";

        try {

            const response = await fetch(
                `${API_BASE_URL}/tickets/${ticketId}/comments`,
                {
                    method: "POST",

                    headers: {
                        ...headers,
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        message: message,
                        is_internal: false
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.detail || "Unable to send message"
                );
            }

            displayComment(data);

            messageInput.value = "";

        } catch (error) {

            messageError.textContent = error.message;
            messageError.style.color = "red";

        }

    });

}


// ==========================================
// 5. CONNECT WEBSOCKET
// ==========================================

function connectWebSocket() {

    if (!connectionStatus) return;

    // Automatically select ws or wss.
    const wsProtocol =
        API_BASE_URL.startsWith("https:") ? "wss:" : "ws:";

    // Extract backend hostname.
    const backendHost =
        API_BASE_URL.replace(/^https?:\/\//, "");

    // Connect to deployed backend.
    const wsUrl =
        `${wsProtocol}//${backendHost}/ws/tickets/${ticketId}?token=${encodeURIComponent(token)}`;

    console.log("Connecting WebSocket:", wsUrl);

    socket = new WebSocket(wsUrl);

    socket.onopen = function () {

        connectionStatus.textContent = "Connected";
        connectionStatus.style.color = "green";

        console.log("WebSocket connected");

    };

    socket.onmessage = function (event) {

        try {

            const data = JSON.parse(event.data);

            if (data.type === "new_comment") {
                displayComment(data.comment);
            }

        } catch (error) {

            console.error("Invalid WebSocket message:", error);

        }

    };

    socket.onerror = function (error) {

        connectionStatus.textContent = "Connection error";
        connectionStatus.style.color = "red";

        console.error("WebSocket error:", error);

    };

    socket.onclose = function (event) {

        connectionStatus.textContent = "Disconnected";
        connectionStatus.style.color = "red";

        console.log("WebSocket disconnected:", event.code);

    };

}


// ==========================================
// 6. LOAD ATTACHMENTS
// ==========================================

async function loadAttachments() {

    if (!attachmentList) return;

    attachmentList.textContent = "Loading attachments...";

    try {

        const response = await fetch(
            `${API_BASE_URL}/tickets/${ticketId}/attachments`,
            { headers }
        );

        if (!response.ok) {
            throw new Error("Unable to load attachments");
        }

        const attachments = await response.json();

        attachmentList.replaceChildren();

        if (attachments.length === 0) {

            attachmentList.textContent =
                "No files uploaded yet.";

            return;
        }

        attachments.forEach(function (file) {

            const item = document.createElement("div");

            item.className = "attachment-item";

            const details = document.createElement("div");

            const filename = document.createElement("div");

            filename.className = "attachment-name";
            filename.textContent = file.filename;

            const fileInfo = document.createElement("small");

            fileInfo.className = "attachment-details";

            fileInfo.textContent =
                `${file.content_type} | ${(file.file_size / 1024).toFixed(1)} KB`;

            details.appendChild(filename);
            details.appendChild(fileInfo);

            const downloadButton = document.createElement("button");

            downloadButton.type = "button";
            downloadButton.className = "attachment-download";
            downloadButton.textContent = "Download";

            downloadButton.addEventListener("click", function () {

                downloadAttachment(file.id, file.filename);

            });

            item.appendChild(details);
            item.appendChild(downloadButton);

            attachmentList.appendChild(item);

        });

    } catch (error) {

        attachmentList.textContent = error.message;

    }

}


// ==========================================
// 7. UPLOAD ATTACHMENT
// ==========================================

if (attachmentForm) {

    attachmentForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const file = attachmentFile.files[0];

        if (!file) {

            attachmentMessage.textContent =
                "Please select a file.";

            attachmentMessage.style.color = "red";

            return;
        }

        if (!ALLOWED_TYPES.includes(file.type)) {

            attachmentMessage.textContent =
                "Only JPG, PNG, PDF and TXT files are allowed.";

            attachmentMessage.style.color = "red";

            return;
        }

        if (file.size > MAX_FILE_SIZE) {

            attachmentMessage.textContent =
                "File size must not exceed 5 MB.";

            attachmentMessage.style.color = "red";

            return;
        }

        if (file.size === 0) {

            attachmentMessage.textContent =
                "Empty files cannot be uploaded.";

            attachmentMessage.style.color = "red";

            return;
        }

        const formData = new FormData();

        formData.append("file", file);

        uploadAttachmentBtn.disabled = true;
        uploadAttachmentBtn.textContent = "Uploading...";

        attachmentMessage.textContent = "";

        try {

            const response = await fetch(
                `${API_BASE_URL}/tickets/${ticketId}/attachments`,
                {
                    method: "POST",
                    headers: headers,
                    body: formData
                }
            );

            const data = await response.json();

            if (!response.ok) {

                throw new Error(
                    data.detail || "File upload failed"
                );

            }

            attachmentMessage.textContent =
                "File uploaded successfully!";

            attachmentMessage.style.color = "green";

            attachmentForm.reset();

            await loadAttachments();

        } catch (error) {

            attachmentMessage.textContent = error.message;
            attachmentMessage.style.color = "red";

        } finally {

            uploadAttachmentBtn.disabled = false;
            uploadAttachmentBtn.textContent = "Upload File";

        }

    });

}


// ==========================================
// 8. DOWNLOAD ATTACHMENT
// ==========================================

async function downloadAttachment(attachmentId, filename) {

    try {

        const response = await fetch(
            `${API_BASE_URL}/tickets/attachments/${attachmentId}/download`,
            { headers }
        );

        if (!response.ok) {

            let errorMessage = "Download failed";

            try {

                const data = await response.json();

                errorMessage = data.detail || errorMessage;

            } catch {
                // Keep default error message.
            }

            throw new Error(errorMessage);

        }

        const blob = await response.blob();

        const downloadUrl = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = downloadUrl;
        link.download = filename;

        document.body.appendChild(link);

        link.click();

        link.remove();

        setTimeout(function () {
            URL.revokeObjectURL(downloadUrl);
        }, 1000);

    } catch (error) {

        if (attachmentMessage) {

            attachmentMessage.textContent = error.message;
            attachmentMessage.style.color = "red";

        }

    }

}


// ==========================================
// 9. UPDATE TICKET STATUS (AGENT ONLY)
// ==========================================

async function updateTicketStatus() {

    const statusElement =
        document.getElementById("ticketStatus");

    const message =
        document.getElementById("statusMessage");

    if (!statusElement || statusElement.tagName !== "SELECT") {
        return;
    }

    const newStatus = statusElement.value;

    const updateButton =
        document.getElementById("updateStatusBtn");

    if (updateButton) {
        updateButton.disabled = true;
    }

    try {

        const response = await fetch(
            `${API_BASE_URL}/tickets/${ticketId}`,
            {
                method: "PATCH",

                headers: {
                    ...headers,
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    status: newStatus
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.detail || "Unable to update status"
            );

        }

        statusElement.value = data.status;

        const currentStatus =
            document.getElementById("ticketCurrentStatus");

        if (currentStatus) {
            currentStatus.textContent = data.status;
        }

        if (message) {

            message.textContent =
                "Ticket status updated successfully!";

            message.style.color = "green";

        }

    } catch (error) {

        if (message) {

            message.textContent = error.message;
            message.style.color = "red";

        }

    } finally {

        if (updateButton) {
            updateButton.disabled = false;
        }

    }

}

window.updateTicketStatus = updateTicketStatus;


// ==========================================
// 10. INITIALIZE PAGE
// ==========================================

async function initializePage() {

    try {

        await loadTicket();

        await loadComments();

        await loadAttachments();

        connectWebSocket();

    } catch (error) {

        if (messageError) {

            messageError.textContent = error.message;
            messageError.style.color = "red";

        } else {

            console.error(error);

        }

    }

}

initializePage();


// ==========================================
// 11. CLOSE WEBSOCKET WHEN LEAVING
// ==========================================

window.addEventListener("beforeunload", function () {

    if (socket) {
        socket.close();
    }

});
