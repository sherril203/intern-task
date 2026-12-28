
document.addEventListener("DOMContentLoaded", () => {
    console.log("Feedback JS Connected");

    const feedbackList = document.getElementById("feedbackList");
    const feedbackCount = document.getElementById("feedbackCount");

    console.log("Feedback List:", feedbackList);
    console.log("Feedback Count:", feedbackCount);
    console.log("API:", API);

    if (feedbackList) {
        loadFeedback();
    }
});


// FETCH FEEDBACK
async function loadFeedback() {

    const feedbackList = document.getElementById("feedbackList");
    const feedbackCount = document.getElementById("feedbackCount");
    const feedbackTemplate = document.getElementById("feedbackTemplate");
    const feedbackStatus = document.getElementById("feedbackStatus");

    if (!feedbackList || !feedbackTemplate) return;

    const showFeedbackStatus = (message) => {
        if (feedbackStatus) {
            feedbackStatus.textContent = message || "";
            feedbackStatus.hidden = !message;
        }
    };

    try {

        feedbackList.replaceChildren();
        showFeedbackStatus("Loading...");

        const response = await fetch(`${API}/getcontact`);

        const result = await response.json();

        console.log("API RESULT:", result);

        if (!response.ok) {
            throw new Error("Failed to fetch feedback");
        }

        const feedbacks = Array.isArray(result)
            ? result
            : result.data || [];

        console.log("Feedback Records:", feedbacks.length);

        feedbackList.replaceChildren();

        if (feedbackCount) {
            feedbackCount.textContent = `${feedbacks.length} Feedbacks`;
        }

        if (feedbacks.length === 0) {
            showFeedbackStatus("No feedback available");
            return;
        }

        showFeedbackStatus("");

        feedbacks.forEach(item => {

            const fragment = feedbackTemplate.content.cloneNode(true);

            fragment.querySelector(".feedback-name").textContent = item.name || "N/A";
            fragment.querySelector(".feedback-email").textContent = item.email || "N/A";
            fragment.querySelector(".feedback-message").textContent = item.message || "No message";

            const deleteBtn = fragment.querySelector(".feedback-delete");
            if (deleteBtn) {
                deleteBtn.addEventListener("click", () => {
                    deleteFeedback(item._id);
                });
            }

            feedbackList.appendChild(fragment);

        });

    } catch (error) {

        console.error("Feedback Error:", error);

        feedbackList.replaceChildren();
        showFeedbackStatus("Unable to load feedback: " + error.message);

    }
}


// DELETE FEEDBACK
async function deleteFeedback(id) {

    if (!confirm("Are you sure you want to delete this feedback?")) return;

    try {

        const response = await fetch(`${API}/contact/${id}`, {
            method: "DELETE"
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Delete failed");
        }

        alert("Feedback deleted successfully!");

        loadFeedback();

    } catch (error) {

        console.error("Delete Error:", error);
        alert(error.message);

    }
}
