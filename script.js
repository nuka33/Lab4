const panels = [...document.querySelectorAll(".step-panel")];
const progressSteps = [...document.querySelectorAll(".progress-step")];
const stepTitle = document.getElementById("step-title");
const currentStepLabel = document.getElementById("current-step-label");
const contentSubtitle = document.getElementById("content-subtitle");
const backButton = document.getElementById("back-button");
const nextButton = document.getElementById("next-button");
const bookingForm = document.getElementById("booking-form");
const serviceInputs = [...document.querySelectorAll('input[name="service"]')];
const dateInput = document.getElementById("appointment-date");
const timeSlotGrid = document.getElementById("time-slot-grid");
const slotSubtitle = document.getElementById("slot-subtitle");
const slotsLoading = document.getElementById("slots-loading");
const slotStatus = document.getElementById("slot-status");
const dateStatus = document.getElementById("date-status");
const fullNameInput = bookingForm.elements.fullName;
const studentIdInput = bookingForm.elements.studentId;
const emailInput = bookingForm.elements.email;
const fullNameError = document.getElementById("fullName-error");
const studentIdError = document.getElementById("studentId-error");
const emailError = document.getElementById("email-error");
const stepError = document.getElementById("step-error");
const successPanel = document.getElementById("success-panel");
const bookAnotherButton = document.getElementById("book-another-button");
const downloadSummaryButton = document.getElementById("download-summary-button");
const returnDashboardButton = document.getElementById("return-dashboard-button");

const summaryService = document.getElementById("summary-service");
const summaryDate = document.getElementById("summary-date");
const summaryTime = document.getElementById("summary-time");
const summaryName = document.getElementById("summary-name");
const summaryContact = document.getElementById("summary-contact");
const summaryNotes = document.getElementById("summary-notes");
const successReference = document.getElementById("success-reference");
const successService = document.getElementById("success-service");
const successDate = document.getElementById("success-date");
const successTime = document.getElementById("success-time");
const successStudent = document.getElementById("success-student");

const stepTitles = {
  1: "Choose a support service",
  2: "Select an appointment time",
  3: "Enter your student details",
  4: "Review and confirm your booking",
};

const stepSubtitles = {
  1: "Select the kind of support you want so we can match you with the right appointment experience.",
  2: "Browse live availability and choose a date and time that fits around classes and campus life.",
  3: "Add the student details staff need for reminders, preparation, and any follow-up support.",
  4: "Review the full appointment summary before you lock in your booking.",
};

const serviceAvailability = {
  "Academic Advising": {
    description: "Advisor sessions matched to registration and planning questions.",
    times: ["9:00 AM", "9:30 AM", "10:30 AM", "1:00 PM", "2:30 PM"],
  },
  "Tutoring Support": {
    description: "Peer tutor availability for high-demand study blocks.",
    times: ["10:00 AM", "11:00 AM", "12:30 PM", "2:00 PM", "3:30 PM"],
  },
  "Career Coaching": {
    description: "Career appointments focused on resumes, interviews, and internships.",
    times: ["9:30 AM", "11:30 AM", "1:30 PM", "3:00 PM"],
  },
  "Wellness Check-In": {
    description: "Support staff sessions with a lighter schedule and private time windows.",
    times: ["10:30 AM", "12:00 PM", "2:30 PM", "4:00 PM"],
  },
};

const state = {
  step: 1,
  selectedService: getSelectedService(),
  selectedTime: "",
  availableSlots: [],
  isLoadingSlots: false,
  slotsLoaded: false,
  lastFetchToken: 0,
  bookingReference: "",
  isConfirmed: false,
};

setDefaultDate();

function setDefaultDate() {
  const nextDay = new Date();
  nextDay.setDate(nextDay.getDate() + 1);
  dateInput.valueAsDate = nextDay;
}

function getSelectedService() {
  return (
    serviceInputs.find((input) => input.checked)?.value || "Academic Advising"
  );
}

function formatDate(value) {
  if (!value) {
    return "Select a date";
  }

  const parsed = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

function generateBookingReference() {
  return `SSC-${Math.floor(10000 + Math.random() * 90000)}`;
}

function getServiceConfig() {
  return serviceAvailability[state.selectedService];
}

function setStepError(message = "") {
  stepError.textContent = message;
}

function setFieldError(input, element, message = "") {
  element.textContent = message;
  input.setAttribute("aria-invalid", message ? "true" : "false");
}

function clearDateError() {
  dateInput.setAttribute("aria-invalid", "false");
  slotStatus.classList.remove("is-error");
  dateStatus.classList.remove("is-error");
}

function showSlotError(message) {
  dateInput.setAttribute("aria-invalid", "true");
  slotStatus.textContent = message;
  slotStatus.classList.add("is-error");
  dateStatus.classList.add("is-error");
}

function deriveSlots(service, dateValue) {
  const baseSlots = [...serviceAvailability[service].times];
  if (!dateValue) {
    return [];
  }

  const dayOfWeek = new Date(`${dateValue}T12:00:00`).getDay();

  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return [];
  }

  if (dayOfWeek === 1) {
    return baseSlots.filter((_, index) => index < baseSlots.length - 1);
  }

  if (dayOfWeek === 5) {
    return baseSlots.filter((time) => !time.startsWith("4:"));
  }

  return baseSlots;
}

function setLoadingState(isLoading) {
  state.isLoadingSlots = isLoading;
  slotsLoading.classList.toggle("is-visible", isLoading);
  timeSlotGrid.classList.toggle("is-loading", isLoading);
}

function renderSlots() {
  timeSlotGrid.innerHTML = "";

  state.availableSlots.forEach((time) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "time-slot";
    button.dataset.time = time;
    button.textContent = time;

    if (time === state.selectedTime) {
      button.classList.add("is-selected");
    }

    button.addEventListener("click", () => {
      state.selectedTime = time;
      renderSlots();
      updateSummary();
      updateStepCompletion();
    });

    timeSlotGrid.appendChild(button);
  });
}

function updateSlotMessaging() {
  const config = getServiceConfig();
  slotSubtitle.textContent = config.description;
  slotStatus.classList.remove("is-error");
  dateStatus.classList.remove("is-error");

  if (state.isLoadingSlots) {
    slotStatus.textContent = "Checking current availability for this service...";
    dateStatus.textContent = `Loading ${state.selectedService} appointments for ${formatDate(
      dateInput.value
    )}.`;
    return;
  }

  if (!dateInput.value) {
    slotStatus.textContent = "Choose a date to see which times are currently open.";
    dateStatus.textContent = "Choose a date to view available appointments.";
    return;
  }

  if (!state.availableSlots.length) {
    slotStatus.textContent =
      "No appointments are available for that date. Try another weekday.";
    dateStatus.textContent = `No open ${state.selectedService.toLowerCase()} slots on ${formatDate(
      dateInput.value
    )}.`;
    slotStatus.classList.add("is-error");
    dateStatus.classList.add("is-error");
    return;
  }

  slotStatus.textContent = `${state.availableSlots.length} time slots available for ${state.selectedService}.`;
  dateStatus.textContent = `Showing live availability for ${formatDate(
    dateInput.value
  )}.`;
}

function fetchAvailableSlots() {
  clearDateError();
  setStepError("");
  state.selectedTime = "";
  state.availableSlots = [];
  state.slotsLoaded = false;
  renderSlots();
  updateSummary();
  updateStepCompletion();

  if (!dateInput.value) {
    updateSlotMessaging();
    return;
  }

  const fetchToken = ++state.lastFetchToken;
  setLoadingState(true);
  updateSlotMessaging();

  window.setTimeout(() => {
    if (fetchToken !== state.lastFetchToken) {
      return;
    }

    state.availableSlots = deriveSlots(state.selectedService, dateInput.value);
    state.selectedTime = state.availableSlots[0] || "";
    state.slotsLoaded = true;
    setLoadingState(false);
    renderSlots();
    updateSlotMessaging();
    updateSummary();
    updateStepCompletion();
  }, 850);
}

function validateName(showNativeMessage = false) {
  const value = fullNameInput.value.trim();
  fullNameInput.value = value;
  let message = "";

  if (!value) {
    message = "Please enter your full name.";
  } else if (value.length < 2) {
    message = "Name must be at least 2 characters.";
  }

  fullNameInput.setCustomValidity(message);
  setFieldError(fullNameInput, fullNameError, message);
  return showNativeMessage ? fullNameInput.reportValidity() : !message;
}

function validateStudentId(showNativeMessage = false) {
  const value = studentIdInput.value.trim();
  studentIdInput.value = value;
  let message = "";

  if (!value) {
    message = "Please enter your student ID.";
  } else if (!/^[Ss]?\d{8}$/.test(value)) {
    message = "Student ID should be 8 digits, with an optional leading S.";
  }

  studentIdInput.setCustomValidity(message);
  setFieldError(studentIdInput, studentIdError, message);
  return showNativeMessage ? studentIdInput.reportValidity() : !message;
}

function validateEmail(showNativeMessage = false) {
  const value = emailInput.value.trim();
  emailInput.value = value;
  emailInput.setCustomValidity("");
  let message = "";

  if (!value) {
    message = "Please enter your university email.";
  } else if (emailInput.validity.typeMismatch) {
    message = "Enter a valid email address.";
  }

  emailInput.setCustomValidity(message);
  setFieldError(emailInput, emailError, message);
  return showNativeMessage ? emailInput.reportValidity() : !message;
}

function isStepComplete(step) {
  if (step === 1) {
    return Boolean(state.selectedService);
  }

  if (step === 2) {
    return Boolean(
      dateInput.value &&
        state.slotsLoaded &&
        !state.isLoadingSlots &&
        state.selectedTime
    );
  }

  if (step === 3) {
    return validateName(false) && validateStudentId(false) && validateEmail(false);
  }

  if (step === 4) {
    return isStepComplete(1) && isStepComplete(2) && isStepComplete(3);
  }

  return false;
}

function updateSummary() {
  const formData = new FormData(bookingForm);
  const fullName = formData.get("fullName")?.trim();
  const studentId = formData.get("studentId")?.trim();
  const email = formData.get("email")?.trim();
  const phone = formData.get("phone")?.trim();
  const notes = formData.get("notes")?.trim();

  summaryService.textContent = state.selectedService;
  summaryDate.textContent = formatDate(dateInput.value);
  summaryTime.textContent = state.selectedTime || "Select a time";
  summaryName.textContent = fullName
    ? studentId
      ? `${fullName} (${studentId})`
      : fullName
    : "Add your information";
  summaryContact.textContent =
    email || phone
      ? [email, phone].filter(Boolean).join(" | ")
      : "Email and phone will appear here";
  summaryNotes.textContent = notes || "No additional notes provided.";
}

function updateSuccessState() {
  const formData = new FormData(bookingForm);
  const fullName = formData.get("fullName")?.trim() || "Student";
  const studentId = formData.get("studentId")?.trim();

  successReference.textContent = state.bookingReference;
  successService.textContent = state.selectedService;
  successDate.textContent = formatDate(dateInput.value);
  successTime.textContent = state.selectedTime || "Select a time";
  successStudent.textContent = studentId ? `${fullName} (${studentId})` : fullName;
}

function updateStepCompletion() {
  progressSteps.forEach((stepElement) => {
    const stepNumber = Number(stepElement.dataset.step);
    const isCurrent = stepNumber === state.step;
    const isComplete = !isCurrent && (state.isConfirmed || isStepComplete(stepNumber));

    stepElement.classList.toggle("is-active", isCurrent && !state.isConfirmed);
    stepElement.classList.toggle("is-complete", isComplete);
  });

  const canAdvance = isStepComplete(state.step);
  nextButton.disabled =
    state.isConfirmed || !canAdvance || (state.isLoadingSlots && state.step === 2);
}

function renderStep() {
  panels.forEach((panel) => {
    panel.classList.toggle(
      "is-visible",
      !state.isConfirmed && Number(panel.dataset.panel) === state.step
    );
  });

  successPanel.hidden = !state.isConfirmed;
  stepTitle.textContent = state.isConfirmed ? "Booking confirmed" : stepTitles[state.step];
  contentSubtitle.textContent = state.isConfirmed
    ? "Your appointment is reserved. Save the summary, book another session, or head back to your dashboard."
    : stepSubtitles[state.step];
  currentStepLabel.textContent = String(state.step);
  backButton.hidden = state.isConfirmed;
  nextButton.hidden = state.isConfirmed;
  backButton.disabled = state.step === 1;
  nextButton.textContent = state.step === 4 ? "Confirm Booking" : "Continue";
  setStepError("");

  if (state.step === 4 || state.isConfirmed) {
    updateSummary();
    updateSuccessState();
  }

  updateStepCompletion();
}

function validateCurrentStep() {
  if (state.step === 2) {
    if (!dateInput.value) {
      setStepError("Choose an appointment date before continuing.");
      dateInput.setAttribute("aria-invalid", "true");
      dateInput.focus();
      return false;
    }

    if (!state.selectedTime || state.isLoadingSlots) {
      setStepError(
        state.isLoadingSlots
          ? "Please wait while appointment times are loading."
          : "Select an available appointment time before continuing."
      );
      showSlotError(
        state.isLoadingSlots
          ? "Appointment times are still loading."
          : "No appointment time is selected yet."
      );
      dateInput.focus();
      return false;
    }

    if (!state.availableSlots.length) {
      setStepError("No appointment slots are available for this date.");
      showSlotError("No appointments are available for that date. Try another weekday.");
      return false;
    }

    clearDateError();
  }

  if (state.step === 3) {
    const isNameValid = validateName(true);
    const isStudentIdValid = validateStudentId(true);
    const isEmailValid = validateEmail(true);

    if (!(isNameValid && isStudentIdValid && isEmailValid)) {
      setStepError("Complete the required student details before continuing.");
    }

    return isNameValid && isStudentIdValid && isEmailValid;
  }

  return true;
}

function setConfirmedView() {
  state.isConfirmed = true;
  state.bookingReference = generateBookingReference();
  updateSummary();
  updateSuccessState();
  renderStep();
}

function resetBookingFlow() {
  bookingForm.reset();
  serviceInputs[0].checked = true;
  state.step = 1;
  state.selectedService = getSelectedService();
  state.selectedTime = "";
  state.availableSlots = [];
  state.isLoadingSlots = false;
  state.slotsLoaded = false;
  state.lastFetchToken = 0;
  state.bookingReference = "";
  state.isConfirmed = false;
  setDefaultDate();
  setStepError("");
  setFieldError(fullNameInput, fullNameError, "");
  setFieldError(studentIdInput, studentIdError, "");
  setFieldError(emailInput, emailError, "");
  clearDateError();
  updateSummary();
  fetchAvailableSlots();
  renderStep();
}

function downloadSummary() {
  const lines = [
    "University Support Center Booking Summary",
    `Reference: ${state.bookingReference}`,
    `Service: ${state.selectedService}`,
    `Date: ${formatDate(dateInput.value)}`,
    `Time: ${state.selectedTime}`,
    `Student: ${summaryName.textContent}`,
    `Contact: ${summaryContact.textContent}`,
    `Notes: ${summaryNotes.textContent}`,
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${state.bookingReference || "booking-summary"}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

serviceInputs.forEach((input) => {
  input.addEventListener("change", () => {
    state.selectedService = input.value;
    fetchAvailableSlots();
    updateSummary();
    renderStep();
  });
});

dateInput.addEventListener("change", () => {
  fetchAvailableSlots();
  renderStep();
});

[fullNameInput, studentIdInput, emailInput].forEach((field) => {
  field.addEventListener("input", () => {
    setStepError("");

    if (field === fullNameInput) {
      validateName(false);
    }

    if (field === studentIdInput) {
      validateStudentId(false);
    }

    if (field === emailInput) {
      validateEmail(false);
    }

    updateSummary();
    updateStepCompletion();
  });

  field.addEventListener("blur", () => {
    if (field === fullNameInput) {
      validateName(false);
    }

    if (field === studentIdInput) {
      validateStudentId(false);
    }

    if (field === emailInput) {
      validateEmail(false);
    }

    updateStepCompletion();
  });
});

bookingForm.addEventListener("input", (event) => {
  if (![fullNameInput, studentIdInput, emailInput].includes(event.target)) {
    setStepError("");
    updateSummary();
    updateStepCompletion();
  }
});

backButton.addEventListener("click", () => {
  if (state.step > 1) {
    state.step -= 1;
    renderStep();
  }
});

nextButton.addEventListener("click", () => {
  if (!validateCurrentStep()) {
    return;
  }

  if (state.step < 4) {
    state.step += 1;
    renderStep();
    return;
  }

  setConfirmedView();
});

bookAnotherButton.addEventListener("click", resetBookingFlow);
returnDashboardButton.addEventListener("click", resetBookingFlow);
downloadSummaryButton.addEventListener("click", downloadSummary);

state.selectedService = getSelectedService();
updateSummary();
fetchAvailableSlots();
renderStep();
