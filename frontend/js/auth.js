
const API_BASE_URL = "https://helpdesk-fastapi-1.onrender.com";

// =====================================
// LOGIN FUNCTIONALITY
// =====================================

const loginForm = document.getElementById("loginForm");

if (loginForm) {

    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        const errorMessage = document.getElementById("errorMessage");

        errorMessage.textContent = "";

        const button = loginForm.querySelector("button");
        button.disabled = true;
        button.textContent = "Signing in...";

        try {

            const formData = new URLSearchParams();

            formData.append("username", email);
            formData.append("password", password);

            const loginResponse = await fetch(
                `${API_BASE_URL}/auth/login`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded"
                    },
                    body: formData
                }
            );

            const loginData = await loginResponse.json();

            if (!loginResponse.ok) {
                throw new Error(loginData.detail || "Invalid credentials");
            }

            const token = loginData.access_token;

            // Get logged-in user details
            const userResponse = await fetch(
                `${API_BASE_URL}/auth/me`,
                {
                    method: "GET",
                    headers: {
                        "Authorization": `Bearer ${token}`
                    }
                }
            );

            const user = await userResponse.json();

            if (!userResponse.ok) {
                throw new Error(user.detail || "Unable to retrieve user");
            }

            // Store session information
            sessionStorage.setItem("access_token", token);
            sessionStorage.setItem("user_id", user.id);
            sessionStorage.setItem("user_role", user.role);

            // Redirect based on role
            if (user.role === "customer") {
                window.location.href = "customer/dashboard.html";
            }
            else if (user.role === "agent") {
                window.location.href = "agent/dashboard.html";
            }
            else if (user.role === "admin") {
                window.location.href = "admin/dashboard.html";
            }
            else {
                throw new Error("Unknown user role");
            }

        }
        catch (error) {

            errorMessage.textContent = error.message;
            console.error(error);

        }
        finally {

            button.disabled = false;
            button.textContent = "Sign In";

        }

    });

}


// =====================================
// REGISTRATION FUNCTIONALITY
// =====================================

const registerForm = document.getElementById("registerForm");

if (registerForm) {

    registerForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const fullname = document.getElementById("fullname").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        const message = document.getElementById("registerMessage");

        const button = registerForm.querySelector("button");

        message.textContent = "";

        button.disabled = true;
        button.textContent = "Registering...";

        try {

            const response = await fetch(
                `${API_BASE_URL}/auth/register`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        fullname: fullname,
                        email: email,
                        password: password
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || "Registration failed");
            }

            message.textContent = "Registration successful! Please login.";
            message.style.color = "green";

            registerForm.reset();

        }
        catch (error) {

            message.textContent = error.message;
            message.style.color = "red";

            console.error(error);

        }
        finally {

            button.disabled = false;
            button.textContent = "Register";

        }

    });

}
