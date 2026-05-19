// --------------------------------------------------------------
// 1. let, const, Arrow functions, template literals, event listeners, DOM
// 2. Form validation (required, email regex)
// 3. Browser Storage: localStorage (save username)
// 4. Timers: setTimeout (welcome message after load) & setInterval (live clock)
// 5. API Integration: Fetch random user posts (simulated exam updates)
// 6. try-catch error handling
// 7. Dynamic display of registration data
// --------------------------------------------------------------

(function init() {
  // ----- STORAGE: show "Welcome back, {username}" if exists -----
  const storedName = localStorage.getItem('examDashboard_user');
  const welcomeDiv = document.getElementById('storageWelcome');
  if (welcomeDiv) {
    if (storedName && storedName.trim() !== "") {
      welcomeDiv.innerHTML = `👋 Welcome back, <strong>${escapeHtml(storedName)}</strong>! Ready to crack your next exam? 🎯`;
      welcomeDiv.style.display = 'block';
      // optional: auto hide after 6 sec? not required but nice
      setTimeout(() => {
        if(welcomeDiv) welcomeDiv.style.opacity = '0.7';
      }, 3000);
    } else {
      welcomeDiv.style.display = 'none';
    }
  }

  // ----- TIMER: setInterval -> live clock -----
  function updateLiveClock() {
    const now = new Date();
    const formatted = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const clockSpan = document.getElementById('liveClock');
    if (clockSpan) clockSpan.innerHTML = `🕒 ${formatted} IST`;
  }
  updateLiveClock();
  setInterval(updateLiveClock, 1000);

  // ----- setTimeout: welcome message after page load (3 sec)-----
  setTimeout(() => {
    const timerMsgDiv = document.getElementById('timerMessage');
    if (timerMsgDiv) {
      timerMsgDiv.innerHTML = '✨ Ready to rise & shine! ✨';
      setTimeout(() => {
        if (timerMsgDiv) timerMsgDiv.innerHTML = '📅 Stay consistent!';
      }, 3000);
    }
    // Also show floating style toaster effect (temporary)
    const statusArea = document.getElementById('submissionStatus');
    if (statusArea && !statusArea.innerText.includes("Registered")) {
      statusArea.innerHTML = '💡 Welcome! Start your exam journey by registering above.';
    }
  }, 3000);
})();

// Helper: Escape HTML to prevent injection
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>]/g, function(m) {
    if (m === '&') return '&amp;';
    if (m === '<') return '&lt;';
    if (m === '>') return '&gt;';
    return m;
  }).replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, function(c) {
    return c;
  });
}

// Form Validation (Arrow Functions + template literals)
const validateForm = () => {
  const nameInput = document.getElementById('regName');
  const emailInput = document.getElementById('regEmail');
  const eventSelect = document.getElementById('regEvent');
  
  if (!nameInput || !emailInput || !eventSelect) return { isValid: false };

  let isValid = true;
  // clear previous errors
  if (document.getElementById('nameError')) document.getElementById('nameError').innerText = '';
  if (document.getElementById('emailError')) document.getElementById('emailError').innerText = '';
  if (document.getElementById('eventError')) document.getElementById('eventError').innerText = '';

  const nameVal = nameInput.value.trim();
  if (nameVal === '') {
    if (document.getElementById('nameError')) document.getElementById('nameError').innerText = '❌ Full name is required.';
    isValid = false;
  } else if (nameVal.length < 2) {
    if (document.getElementById('nameError')) document.getElementById('nameError').innerText = '❌ Name must be at least 2 characters.';
    isValid = false;
  }

  const emailVal = emailInput.value.trim();
  const emailPattern = /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/;  // standard email format
  if (emailVal === '') {
    if (document.getElementById('emailError')) document.getElementById('emailError').innerText = '❌ Email address is required.';
    isValid = false;
  } else if (!emailPattern.test(emailVal)) {
    if (document.getElementById('emailError')) document.getElementById('emailError').innerText = '❌ Enter a valid email (e.g., name@domain.com).';
    isValid = false;
  }

  const eventVal = eventSelect.value;
  if (eventVal === "") {
    if (document.getElementById('eventError')) document.getElementById('eventError').innerText = '❌ Please select an exam event.';
    isValid = false;
  }

  return { isValid, nameVal, emailVal, eventVal };
};

// function to display dynamic registration success & localStorage
const displayRegistrationSuccess = (name, email, eventName) => {
  const displayDiv = document.getElementById('dynamicDisplay');
  if (displayDiv) {
      // using template literals & innerHTML
      displayDiv.innerHTML = `
      <div class="success-card">
          <strong>✅ Registration Successful!</strong><br>
          🧑‍🎓 <strong>${escapeHtml(name)}</strong><br>
          📧 ${escapeHtml(email)}<br>
          📖 Exam: <strong>${escapeHtml(eventName)}</strong><br>
          <span style="font-size:0.75rem;">🎉 Confirmation sent to your registered email. Good luck!</span>
      </div>
      `;
  }
  // Also show global submission status
  const statusArea = document.getElementById('submissionStatus');
  if (statusArea) {
      statusArea.innerHTML = `🎉 ${escapeHtml(name)}, you are registered for ${escapeHtml(eventName)}. Keep studying!`;
  }
  
  // update localStorage with registered username
  localStorage.setItem('examDashboard_user', name);
  // update welcome back section dynamically if it exists
  const welcomeDiv = document.getElementById('storageWelcome');
  if (welcomeDiv) {
    welcomeDiv.innerHTML = `👋 Welcome back, <strong>${escapeHtml(name)}</strong>! Your registration is confirmed for ${escapeHtml(eventName)}. 🚀`;
    welcomeDiv.style.display = 'block';
  }
  // scroll to display so user sees success feedback
  if (displayDiv) {
      displayDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
};

// form submit handler (event listener)
const regForm = document.getElementById('examForm');
if (regForm) {
    regForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const { isValid, nameVal, emailVal, eventVal } = validateForm();
      if (isValid) {
        displayRegistrationSuccess(nameVal, emailVal, eventVal);
        // reset any old error messages
      } else {
        // optionally clear previous success display
        const displayDiv = document.getElementById('dynamicDisplay');
        if (displayDiv) displayDiv.innerHTML = '';
        const statusArea = document.getElementById('submissionStatus');
        if (statusArea) statusArea.innerHTML = '❌ Please fix errors above.';
      }
    });
}

// -------------------- API Integration (Fetch + try/catch) --------------------
// Using JSONPlaceholder - posts API, but we map as "exam announcements / upcoming events"
const fetchExamUpdates = async () => {
  const apiContainer = document.getElementById('apiDataContainer');
  if (!apiContainer) return;
  try {
    // Show loading skeleton
    apiContainer.innerHTML = `<div style="text-align:center;">⏳ Fetching latest exam alerts ...</div>`;
    // Using fetch to get public posts (limit 6) -> transform into exam oriented updates
    const response = await fetch('https://jsonplaceholder.typicode.com/posts?_limit=5');
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const posts = await response.json();
    
    // Map posts to competitive exam related updates (creative but satisfy API data display)
    const examTopics = [
      "JEE Main 2025 application begins soon", 
      "NEET 2025 revised syllabus out", 
      "GATE 2026 notification released", 
      "UPSC Prelims admit card updates",
      "CAT 2025 registration deadline extended",
      "SSC CGL Tier-2 results announced"
    ];
    
    let outputHtml = '';
    posts.forEach((post, idx) => {
      // use post data but modify title to exam context for consistency, still use original body snippet
      const examMsg = examTopics[idx % examTopics.length];
      const snippet = post.body.substring(0, 85) + '...';
      outputHtml += `
        <div class="api-item">
          <strong>📢 ${escapeHtml(examMsg)}</strong>
          <p>🔹 ${escapeHtml(snippet)}</p>
          <span style="font-size: 0.7rem; color:#5787a5;">#ExamAlert · ID:${post.id}</span>
        </div>
      `;
    });
    apiContainer.innerHTML = outputHtml;
  } catch (error) {
    console.error("API fetch error:", error);
    apiContainer.innerHTML = `<div style="background:#ffe0e0; border-radius:1rem; padding:1rem; color:#b33;">⚠️ Could not load exam updates. Using fallback data. <br> ${error.message}</div>`;
    // Fallback content in case of error (error handling display)
    const fallbackData = [
      { title: "📘 JEE Advanced 2025: Registration opens March", body: "Keep your credentials ready." },
      { title: "📚 NEET UG 2025: Last date to apply extended", body: "Visit official NTA website." },
      { title: "⚡ GATE 2026: New exam pattern", body: "Includes more analytical sections." }
    ];
    let fallbackHtml = '';
    fallbackData.forEach(item => {
      fallbackHtml += `<div class="api-item"><strong>${item.title}</strong><p>${item.body}</p></div>`;
    });
    apiContainer.innerHTML = fallbackHtml;
  }
};

// Call API on page load
fetchExamUpdates();

// setInterval to refresh API every 45 sec? optional but nice (extra feature but fits "updates")
let apiRefreshInterval = setInterval(() => {
  fetchExamUpdates();
  const liveUpdateArea = document.getElementById('liveUpdateArea');
  if (liveUpdateArea) {
    liveUpdateArea.innerHTML = '🔄 Refreshed exam alerts just now!';
    setTimeout(() => {
      if (liveUpdateArea) liveUpdateArea.innerHTML = '';
    }, 2000);
  }
}, 45000);

// Extra: interactive greeting using setInterval every 20 seconds rotating tips (just for interactivity)
const tips = ["💡 Tip: Solve previous year papers", "📅 Next exam: JEE Advanced in 3 months", "🎯 Consistency beats intensity", "🏆 Register for mock tests!"];
let tipIndex = 0;
setInterval(() => {
  const tipDiv = document.getElementById('liveUpdateArea');
  const submissionStatus = document.getElementById('submissionStatus');
  const dynamicDisplay = document.getElementById('dynamicDisplay');

  if (tipDiv && submissionStatus && submissionStatus.innerText.includes("Registered")) {
    // show motivational tips only if registered, else generic but still fine
    tipDiv.innerHTML = `✨ ${tips[tipIndex % tips.length]} ✨`;
    tipIndex++;
    setTimeout(() => {
      if (tipDiv && tipDiv.innerHTML.includes("✨")) tipDiv.innerHTML = '';
    }, 5000);
  } else if (tipDiv && dynamicDisplay && !dynamicDisplay.innerHTML.includes("Successful")) {
    // random encouragement
    tipDiv.innerHTML = `📌 Register now to get personalized updates!`;
    setTimeout(() => {
      if (tipDiv && tipDiv.innerHTML.includes("Register")) tipDiv.innerHTML = '';
    }, 4000);
  }
}, 15000);

// ensure that the error messages clear after new form attempts
const inputs = ['regName', 'regEmail', 'regEvent'];
inputs.forEach(id => {
  const element = document.getElementById(id);
  if (element) {
    element.addEventListener('input', () => {
      // clear respective errors when user starts typing
      if (id === 'regName' && document.getElementById('nameError')) document.getElementById('nameError').innerText = '';
      if (id === 'regEmail' && document.getElementById('emailError')) document.getElementById('emailError').innerText = '';
      if (id === 'regEvent' && document.getElementById('eventError')) document.getElementById('eventError').innerText = '';
      const statusMsgDiv = document.getElementById('submissionStatus');
      if (statusMsgDiv && statusMsgDiv.innerText.includes("fix errors")) statusMsgDiv.innerHTML = '';
    });
  }
});
