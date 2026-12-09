document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  const activityDetails = new Map();

  function renderParticipants(container, participants) {
    const heading = document.createElement("h5");
    heading.textContent = "Participants";

    const count = document.createElement("span");
    count.className = "participant-count";
    count.textContent = participants.length;
    heading.appendChild(count);

    const list = document.createElement("ul");
    list.className = "participant-list";

    if (participants.length === 0) {
      const emptyState = document.createElement("li");
      emptyState.className = "empty-state";
      emptyState.textContent = "No participants yet";
      list.appendChild(emptyState);
    } else {
      participants.forEach((participant) => {
        const item = document.createElement("li");
        item.className = "participant-row";

        const name = document.createElement("span");
        name.className = "participant-name";
        name.textContent = participant;

        const removeButton = document.createElement("button");
        removeButton.className = "remove-participant-button";
        removeButton.type = "button";
        removeButton.dataset.participant = participant;
        removeButton.setAttribute("aria-label", `Unregister ${participant}`);
        removeButton.title = `Unregister ${participant}`;
        removeButton.innerHTML = `
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9 3h6l1 2h5v2H3V5h5l1-2Zm-3 6h12l-1 12H7L6 9Zm3 2v8h2v-8H9Zm4 0v8h2v-8h-2Z" />
          </svg>
        `;

        item.append(name, removeButton);
        list.appendChild(item);
      });
    }

    container.replaceChildren(heading, list);
  }

  function updateAvailability(activityCard, details) {
    const spotsLeft = details.max_participants - details.participants.length;
    activityCard.querySelector(".availability").lastChild.textContent = ` ${spotsLeft} spots left`;
  }

  // Function to fetch activities from API
  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();

      // Clear loading message
      activitiesList.innerHTML = "";
      activityDetails.clear();
      activitySelect.innerHTML = '<option value="">-- Select an activity --</option>';

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";
        activityCard.dataset.activityName = name;

        const spotsLeft = details.max_participants - details.participants.length;
        activityDetails.set(name, details);

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p class="availability"><strong>Availability:</strong> ${spotsLeft} spots left</p>
        `;

        const participantsSection = document.createElement("section");
        participantsSection.className = "participants";
        participantsSection.setAttribute("aria-label", `${name} participants`);
        renderParticipants(participantsSection, details.participants);
        activityCard.appendChild(participantsSection);

        activitiesList.appendChild(activityCard);

        // Add option to select dropdown
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });
    } catch (error) {
      activitiesList.innerHTML = "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "success";
        const details = activityDetails.get(activity);
        const activityCard = Array.from(activitiesList.children).find(
          (card) => card.dataset.activityName === activity
        );
        if (details && activityCard) {
          details.participants.push(email);
          renderParticipants(activityCard.querySelector(".participants"), details.participants);
          updateAvailability(activityCard, details);
        }
        signupForm.reset();
        await fetchActivities();
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "error";
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to sign up. Please try again.";
      messageDiv.className = "error";
      messageDiv.classList.remove("hidden");
      console.error("Error signing up:", error);
    }
  });

  activitiesList.addEventListener("click", async (event) => {
    const removeButton = event.target.closest(".remove-participant-button");
    if (!removeButton) {
      return;
    }

    const activityCard = removeButton.closest(".activity-card");
    const activity = activityCard.dataset.activityName;
    const email = removeButton.dataset.participant;
    removeButton.disabled = true;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/participants?email=${encodeURIComponent(email)}`,
        { method: "DELETE" }
      );
      const result = await response.json();

      if (!response.ok) {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "error";
      } else {
        const details = activityDetails.get(activity);
        const participantIndex = details.participants.indexOf(email);
        if (participantIndex !== -1) {
          details.participants.splice(participantIndex, 1);
        }
        renderParticipants(activityCard.querySelector(".participants"), details.participants);
        updateAvailability(activityCard, details);
        messageDiv.textContent = result.message;
        messageDiv.className = "success";
      }

      messageDiv.classList.remove("hidden");
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to unregister. Please try again.";
      messageDiv.className = "error";
      messageDiv.classList.remove("hidden");
      console.error("Error unregistering participant:", error);
    } finally {
      removeButton.disabled = false;
    }
  });

  // Initialize app
  fetchActivities();
});
