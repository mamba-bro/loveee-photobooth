/**
 * ============================================================================
 * loveee.lol — Frontend Photobooth, Synced Lyrics, Canvas Strip & API Engine
 * ============================================================================
 */

// 👉 PASTE YOUR DEPLOYED GOOGLE APPS SCRIPT WEB APP URL RIGHT HERE:
const GAS_BACKEND_URL = "https://script.google.com/macros/s/AKfycbzXX1NJIx3iKiK2Gi_WBktx0d2iPDf7PmPnFZQd_2ugKijuPk8FzBHNFgqw-dm_5VxB5g/exec";

// Application State
const state = {
  role: "partner1", // 'partner1' or 'partner2'
  verifiedEmail: "",
  secretCode: "",
  currentPoseIndex: 0,
  myPhotos: [null, null, null, null, null],
  partner1Photos: [],
  partner1City: "PARTNER 1",
  partner1Email: "",
  isMirrored: true,
  stream: null,
  selectedFilter: "original",
  frameColor: "#fcf7f2",
  textColor: "#2e1b17",
  adminToken: "",
  adminUsersCache: []
};

/* ============================================================================
   1. TIME-SYNCED LYRICS ENGINE ("we fell in love in october" - girl in red)
   ============================================================================ */

const OCTOBER_LYRICS = [
  { time: 0.2,    text: "♪ autumn guitar intro..." },
  { time: 17.20,  text: "Smoking cigarettes on the roof..." },
  { time: 23.95,  text: "You look so pretty and I love this view..." },
  { time: 31.10,  text: "We fell in love in October..." },
  { time: 36.40,  text: "That's why, I love fall..." },
  { time: 40.55,  text: "Looking at the stars..." },
  { time: 43.90,  text: "Admiring from afar..." },
  { time: 47.45,  text: "My girl, my girl, my girl..." },
  { time: 51.65,  text: "You will be my girl..." },
  { time: 54.75,  text: "My girl, my girl, my girl..." },
  { time: 58.85,  text: "You will be my world..." },
  { time: 62.20,  text: "My world, my world, my world..." },
  { time: 66.10,  text: "You will be my girl..." },
  { time: 70.00,  text: "♪ ..." },
  { time: 76.35,  text: "Smoking cigarettes on the roof..." },
  { time: 82.70,  text: "You look so pretty and I love this view..." },
  { time: 89.85,  text: "Don't bother looking down..." },
  { time: 94.00,  text: "We're not going that way..." },
  { time: 97.85,  text: "At least I know I am here to stay..." },
  { time: 104.95, text: "We fell in love in October..." },
  { time: 110.15, text: "That's why, I love fall..." },
  { time: 114.20, text: "Looking at the stars..." },
  { time: 117.65, text: "Admiring from afar..." },
  { time: 123.35, text: "(My girl, my girl, my girl...)" },
  { time: 134.90, text: "My girl, my girl, my girl..." },
  { time: 140.10, text: "You will be my girl..." },
  { time: 143.50, text: "My girl, my girl, my girl..." },
  { time: 148.00, text: "You will be my girl..." },
  { time: 150.90, text: "My girl, my girl, my girl..." },
  { time: 155.30, text: "You will be my girl..." },
  { time: 158.45, text: "My girl, my girl, my girl..." },
  { time: 162.30, text: "You will be my world..." },
  { time: 165.80, text: "My world, my world, my world..." },
  { time: 170.00, text: "You will be my girl..." },
  { time: 175.00, text: "♪ we fell in love in october..." }
];
let lastLyricIndex = -1;

function initMusicAndLyrics() {
  const audio = document.getElementById("bg-music");
  const vinylDisc = document.getElementById("vinyl-disc");
  const lyricEl = document.getElementById("synced-lyric-line");
  const toggleBtn = document.getElementById("music-toggle-btn");
  const muteBtn = document.getElementById("mute-toggle-btn");

  const startPlayback = () => {
    if (audio.paused) {
      audio.play().then(() => {
        vinylDisc.classList.add("spinning");
      }).catch(() => {});
    }
  };

  document.body.addEventListener("click", startPlayback, { once: true });

  toggleBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (audio.paused) {
      audio.play();
      vinylDisc.classList.add("spinning");
    } else {
      audio.pause();
      vinylDisc.classList.remove("spinning");
    }
  });

  muteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    audio.muted = !audio.muted;
    muteBtn.textContent = audio.muted ? "🔇" : "🔊";
  });

  audio.addEventListener("timeupdate", () => {
    const currentTime = audio.currentTime;
    let activeIdx = 0;
    for (let i = 0; i < OCTOBER_LYRICS.length; i++) {
      if (currentTime >= OCTOBER_LYRICS[i].time) {
        activeIdx = i;
      }
    }
    if (activeIdx !== lastLyricIndex) {
      lastLyricIndex = activeIdx;
      lyricEl.classList.add("lyric-fade");
      setTimeout(() => {
        lyricEl.textContent = OCTOBER_LYRICS[activeIdx].text;
        lyricEl.classList.remove("lyric-fade");
      }, 280);
    }
  });
}

/* ============================================================================
   2. AUTUMN PARTICLES & URL SECRET CODE DETECTION
   ============================================================================ */

function createAutumnParticles() {
  const container = document.getElementById("autumn-particles");
  for (let i = 0; i < 16; i++) {
    const leaf = document.createElement("div");
    leaf.className = "autumn-leaf";
    leaf.style.left = Math.random() * 100 + "vw";
    leaf.style.animationDuration = (10 + Math.random() * 14) + "s";
    leaf.style.animationDelay = (Math.random() * 8) + "s";
    container.appendChild(leaf);
  }
}

function checkIncomingUrlCode() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  if (code) {
    const cleanCode = code.trim().toUpperCase();
    state.secretCode = cleanCode;
    document.getElementById("incoming-code-banner").classList.remove("hidden");
    document.getElementById("banner-code-text").textContent = cleanCode;
    document.getElementById("secret-code-input").value = cleanCode;
    selectRole("partner2");
  }
}

/* ============================================================================
   3. NAVIGATION & ROLE SELECTION
   ============================================================================ */

function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(screenId).classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function selectRole(role) {
  state.role = role;
  document.getElementById("role-partner1-btn").classList.toggle("active", role === "partner1");
  document.getElementById("role-partner2-btn").classList.toggle("active", role === "partner2");
  document.getElementById("secret-code-input-group").classList.toggle("hidden", role === "partner1");
}

/* ============================================================================
   4. BACKEND API CALL HELPER (CORS-Safe Google Apps Script POST)
   ============================================================================ */

async function callBackend(payload) {
  if (!GAS_BACKEND_URL || GAS_BACKEND_URL.includes("PASTE_YOUR")) {
    throw new Error("Please paste your Google Apps Script Web App URL on Line 8 of app.js!");
  }
  const res = await fetch(GAS_BACKEND_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

/* ============================================================================
   5. GMAIL OTP VERIFICATION FLOW
   ============================================================================ */

async function handleSendUserOtp() {
  const email = document.getElementById("user-email-input").value.trim();
  const statusEl = document.getElementById("auth-status-msg");
  const btn = document.getElementById("send-otp-btn");

  if (!email || !email.includes("@")) {
    statusEl.textContent = "Please enter a valid Gmail address.";
    return;
  }

  if (state.role === "partner2") {
    const codeInput = document.getElementById("secret-code-input").value.trim().toUpperCase();
    if (!codeInput) {
      statusEl.textContent = "Please enter Partner 1's Secret Code.";
      return;
    }
    state.secretCode = codeInput;
  }

  btn.disabled = true;
  btn.textContent = "Sending...";
  statusEl.textContent = "Sending a 6-digit OTP to your Gmail...";

  try {
    const result = await callBackend({ action: "send_otp", email });
    statusEl.textContent = result.message;
    if (result.success) {
      document.getElementById("otp-verify-group").classList.remove("hidden");
    }
  } catch (err) {
    statusEl.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "Resend OTP";
  }
}

async function handleVerifyUserOtp() {
  const email = document.getElementById("user-email-input").value.trim();
  const otp = document.getElementById("user-otp-input").value.trim();
  const statusEl = document.getElementById("auth-status-msg");
  const btn = document.getElementById("verify-otp-btn");

  if (otp.length !== 6) {
    statusEl.textContent = "Please enter the 6-digit OTP from your Gmail.";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Verifying...";

  try {
    const verifyRes = await callBackend({ action: "verify_otp", email, otp });
    if (!verifyRes.success) {
      statusEl.textContent = verifyRes.message;
      btn.disabled = false;
      btn.textContent = "Verify & Enter";
      return;
    }

    state.verifiedEmail = verifyRes.email;

    if (state.role === "partner2") {
      statusEl.textContent = "Linking with Partner 1's Secret Code & loading their 5 poses...";
      const sessionRes = await callBackend({
        action: "get_session",
        secretCode: state.secretCode,
        email: state.verifiedEmail
      });

      if (!sessionRes.success) {
        statusEl.textContent = sessionRes.message;
        btn.disabled = false;
        btn.textContent = "Verify & Enter";
        return;
      }

      state.partner1Photos = sessionRes.partner1Photos || [];
      state.partner1City = sessionRes.partner1City || "PARTNER 1";
      state.partner1Email = sessionRes.partner1Email || "";
    }

    await enterPhotoboothScreen();
  } catch (err) {
    statusEl.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "Verify & Enter";
  }
}

/* ============================================================================
   6. 5-POSE PHOTOBOOTH & SIDE-BY-SIDE POSE MATCHING
   ============================================================================ */

async function enterPhotoboothScreen() {
  showScreen("screen-booth");

  const stage = document.getElementById("booth-stage");
  const refBox = document.getElementById("partner1-reference-box");
  const badge = document.getElementById("booth-role-badge");
  const heading = document.getElementById("booth-heading");
  const finishBtn = document.getElementById("finish-poses-btn");

  if (state.role === "partner2") {
    stage.classList.add("side-by-side");
    refBox.classList.remove("hidden");
    badge.textContent = `PARTNER 2 • MATCHING ${state.secretCode}`;
    heading.textContent = "Match Partner 1’s 5 Poses Side-by-Side";
    finishBtn.textContent = "Proceed to Darkroom Studio (Filters & Text) →";
  } else {
    stage.classList.remove("side-by-side");
    refBox.classList.add("hidden");
    badge.textContent = "PARTNER 1 • RECORDING 5 POSES";
    heading.textContent = "Strike Your 5 Poses";
    finishBtn.textContent = "Save 5 Poses & Generate Secret Link →";
  }

  selectPoseSlot(0);
  await startWebcam();
}

async function startWebcam() {
  try {
    const video = document.getElementById("webcam-video");
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: "user" },
      audio: false
    });
    video.srcObject = state.stream;
  } catch (err) {
    document.getElementById("booth-status-msg").textContent =
      "Camera permission wasn't granted — you can allow camera access or use 'Upload Photo Instead' for each pose.";
  }
}

function selectPoseSlot(index) {
  state.currentPoseIndex = index;
  const humanNum = index + 1;

  document.getElementById("current-pose-num").textContent = humanNum;
  document.getElementById("live-pose-num").textContent = humanNum;
  document.getElementById("snap-btn-pose-num").textContent = humanNum;
  document.getElementById("ref-pose-num").textContent = humanNum;

  document.querySelectorAll(".pose-slot").forEach((slot, idx) => {
    slot.classList.toggle("active", idx === index);
  });

  if (state.role === "partner2" && state.partner1Photos[index]) {
    document.getElementById("partner1-ref-img").src = state.partner1Photos[index];
  }
}

function triggerCameraFlash() {
  const flash = document.getElementById("camera-flash");
  flash.classList.add("flash-active");
  setTimeout(() => flash.classList.remove("flash-active"), 120);
}

function captureCurrentWebcamFrame() {
  const video = document.getElementById("webcam-video");
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext("2d");

  if (state.isMirrored) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }

  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const targetRatio = 4 / 3;
  let sx = 0, sy = 0, sw = vw, sh = vh;

  if (vw / vh > targetRatio) {
    sw = vh * targetRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / targetRatio;
    sy = (vh - sh) / 2;
  }

  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.84);
}

function savePoseToSlot(index, dataUrl) {
  state.myPhotos[index] = dataUrl;
  const thumb = document.getElementById(`thumb-${index}`);
  thumb.src = dataUrl;
  thumb.classList.remove("hidden");

  const allFiveTaken = state.myPhotos.every(p => p !== null);
  document.getElementById("finish-poses-btn").disabled = !allFiveTaken;
}

async function runCountdownAndSnap(poseIndex) {
  selectPoseSlot(poseIndex);
  const overlay = document.getElementById("countdown-overlay");
  overlay.classList.remove("hidden");

  for (let count = 3; count >= 1; count--) {
    overlay.textContent = count;
    await new Promise(r => setTimeout(r, 850));
  }

  overlay.classList.add("hidden");
  triggerCameraFlash();
  const frameDataUrl = captureCurrentWebcamFrame();
  savePoseToSlot(poseIndex, frameDataUrl);

  const nextEmpty = state.myPhotos.findIndex(p => p === null);
  if (nextEmpty !== -1) {
    selectPoseSlot(nextEmpty);
  }
}

async function autoShootAll5Poses() {
  document.getElementById("auto-5-poses-btn").disabled = true;
  document.getElementById("snap-pose-btn").disabled = true;

  for (let i = 0; i < 5; i++) {
    await runCountdownAndSnap(i);
    if (i < 4) await new Promise(r => setTimeout(r, 700));
  }

  document.getElementById("auto-5-poses-btn").disabled = false;
  document.getElementById("snap-pose-btn").disabled = false;
}

/* ============================================================================
   7. LOCK IN 5 POSES (PARTNER 1 SAVES JSON / PARTNER 2 ENTERS DARKROOM STUDIO)
   ============================================================================ */

async function handleFinishPoses() {
  const statusEl = document.getElementById("booth-status-msg");
  const btn = document.getElementById("finish-poses-btn");
  const city = document.getElementById("user-city-input").value.trim() || (state.role === "partner1" ? "HERE" : "THERE");
  const secretNote = document.getElementById("user-secret-note").value.trim();

  if (state.role === "partner1") {
    btn.disabled = true;
    btn.textContent = "Saving your 5 poses to database...";
    statusEl.textContent = "Creating your Secret Code & JSON file...";

    try {
      const res = await callBackend({
        action: "create_session",
        email: state.verifiedEmail,
        city: city,
        secretNote: secretNote,
        photos: state.myPhotos
      });

      if (!res.success) {
        statusEl.textContent = res.message;
        btn.disabled = false;
        return;
      }

      state.secretCode = res.secretCode;
      const shareUrl = `${window.location.origin}/?code=${res.secretCode}`;
      document.getElementById("generated-secret-code").textContent = res.secretCode;
      document.getElementById("shareable-link-input").value = shareUrl;
      showScreen("screen-share");
    } catch (err) {
      statusEl.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  } else {
    showScreen("screen-studio");
    await renderFinalPhotoboothStrip();
  }
}

/* ============================================================================
   8. PARTNER 2 DARKROOM STUDIO (CANVAS MERGE + FILTERS + CUSTOM TEXT)
   ============================================================================ */

function setStripFilter(filterName) {
  state.selectedFilter = filterName;
  document.querySelectorAll("#filter-pills .filter-pill").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.filter === filterName);
  });
  renderFinalPhotoboothStrip();
}

function setStripFrame(frameHex, textHex) {
  state.frameColor = frameHex;
  state.textColor = textHex;
  document.querySelectorAll("#frame-pills .filter-pill").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.frame === frameHex);
  });
  renderFinalPhotoboothStrip();
}

function loadImgElement(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderFinalPhotoboothStrip() {
  const canvas = document.getElementById("final-strip-canvas");
  const ctx = canvas.getContext("2d");

  const W = canvas.width;   // 840
  const H = canvas.height;  // 1760

  ctx.fillStyle = state.frameColor;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = state.textColor;
  ctx.globalAlpha = 0.2;
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.globalAlpha = 1.0;

  ctx.fillStyle = state.textColor;
  ctx.font = "600 18px 'Inter', sans-serif";
  ctx.textAlign = "center";
  const city1 = (state.partner1City || "HERE").toUpperCase();
  const city2 = (document.getElementById("user-city-input").value.trim() || "THERE").toUpperCase();
  const dateStr = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase();
  ctx.fillText(`${city1}  ↔  ${city2}   •   ${dateStr}`, W / 2, 62);

  const marginX = 44;
  const gapX = 16;
  const startY = 90;
  const rowGapY = 20;
  const photoW = (W - marginX * 2 - gapX) / 2;
  const photoH = 276;

  let filterCss = "none";
  if (state.selectedFilter === "greyish") {
    filterCss = "grayscale(100%) contrast(1.08)";
  } else if (state.selectedFilter === "october") {
    filterCss = "sepia(0.55) contrast(1.06) brightness(0.97) saturate(1.15)";
  } else if (state.selectedFilter === "rosewood") {
    filterCss = "sepia(0.28) saturate(1.25) hue-rotate(-12deg) contrast(1.04)";
  } else if (state.selectedFilter === "retro90s") {
    filterCss = "contrast(1.22) saturate(0.85) sepia(0.18)";
  }

  for (let row = 0; row < 5; row++) {
    const y = startY + row * (photoH + rowGapY);
    const leftX = marginX;
    const rightX = marginX + photoW + gapX;

    const p1Img = await loadImgElement(state.partner1Photos[row]);
    const p2Img = await loadImgElement(state.myPhotos[row]);

    ctx.save();
    ctx.filter = filterCss;

    if (p1Img) {
      ctx.drawImage(p1Img, leftX, y, photoW, photoH);
    }
    if (p2Img) {
      ctx.drawImage(p2Img, rightX, y, photoW, photoH);
    }
    ctx.restore();
  }

  const customCaption = document.getElementById("custom-strip-text-input").value.trim() || "we fell in love in october";
  ctx.fillStyle = state.textColor;
  ctx.font = "italic 600 40px 'Cormorant Garamond', Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(`“${customCaption}”`, W / 2, H - 102);

  ctx.globalAlpha = 0.68;
  ctx.font = "500 16px 'Inter', sans-serif";
  ctx.fillText(`loveee.lol  •  secret code ${state.secretCode}`, W / 2, H - 52);
  ctx.globalAlpha = 1.0;
}

async function handleSubmitFinalStrip() {
  const btn = document.getElementById("submit-final-strip-btn");
  const statusEl = document.getElementById("studio-status-msg");
  const canvas = document.getElementById("final-strip-canvas");

  btn.disabled = true;
  btn.textContent = "Developing film & sending to your Gmails...";
  statusEl.textContent = "Merging your 10 photos and sealing your letters...";

  try {
    await renderFinalPhotoboothStrip();
    const finalStripBase64 = canvas.toDataURL("image/png");
    const city2 = document.getElementById("user-city-input").value.trim() || "THERE";
    const secretNote2 = document.getElementById("user-secret-note").value.trim();
    const customCaption = document.getElementById("custom-strip-text-input").value.trim();

    const res = await callBackend({
      action: "complete_session",
      secretCode: state.secretCode,
      email: state.verifiedEmail,
      city: city2,
      secretNote: secretNote2,
      photos: state.myPhotos,
      customCaption: customCaption,
      filterUsed: state.selectedFilter,
      finalStripBase64: finalStripBase64
    });

    if (!res.success) {
      statusEl.textContent = res.message;
      btn.disabled = false;
      btn.textContent = "💌 Submit & Send to Our Gmails";
      return;
    }

    showScreen("screen-developing");
  } catch (err) {
    statusEl.textContent = err.message;
    btn.disabled = false;
    btn.textContent = "💌 Submit & Send to Our Gmails";
  }
}

/* ============================================================================
   9. MODALS: REQUEST YOUR DATA & ADMIN PORTAL
   ============================================================================ */

function openModal(id) {
  document.getElementById(id).classList.remove("hidden");
}

function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}

async function handleRecoverSendOtp() {
  const email = document.getElementById("recover-email-input").value.trim();
  const statusEl = document.getElementById("recover-status-msg");
  if (!email) {
    statusEl.textContent = "Enter your Gmail address first.";
    return;
  }
  statusEl.textContent = "Sending verification OTP...";
  try {
    const res = await callBackend({ action: "send_otp", email });
    statusEl.textContent = res.message;
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

async function handleRecoverSubmit() {
  const email = document.getElementById("recover-email-input").value.trim();
  const otp = document.getElementById("recover-otp-input").value.trim();
  const message = document.getElementById("recover-msg-input").value.trim();
  const statusEl = document.getElementById("recover-status-msg");
  const btn = document.getElementById("recover-submit-btn");

  btn.disabled = true;
  statusEl.textContent = "Searching database and re-sending your photobooth strips...";

  try {
    const res = await callBackend({ action: "recover_data", email, otp, message });
    statusEl.textContent = res.message;
  } catch (err) {
    statusEl.textContent = err.message;
  } finally {
    btn.disabled = false;
  }
}

async function handleAdminSendOtp() {
  const email = document.getElementById("admin-email-input").value.trim();
  const statusEl = document.getElementById("admin-status-msg");
  statusEl.textContent = "Verifying Admin email on Google server...";
  try {
    const res = await callBackend({ action: "admin_send_otp", email });
    statusEl.textContent = res.message;
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

async function handleAdminVerify() {
  const email = document.getElementById("admin-email-input").value.trim();
  const otp = document.getElementById("admin-otp-input").value.trim();
  const statusEl = document.getElementById("admin-status-msg");

  statusEl.textContent = "Unlocking Admin Portal...";
  try {
    const res = await callBackend({ action: "admin_verify", email, otp });
    if (!res.success) {
      statusEl.textContent = res.message;
      return;
    }

    state.adminToken = res.adminToken;
    state.adminUsersCache = res.users || [];

    document.getElementById("admin-login-view").classList.add("hidden");
    document.getElementById("admin-dashboard-view").classList.remove("hidden");
    statusEl.textContent = "Admin Portal unlocked.";

    document.getElementById("admin-total-users").textContent = state.adminUsersCache.length;
    document.getElementById("admin-total-sessions").textContent = (res.sessions || []).length;

    const emailsBox = document.getElementById("admin-emails-list");
    emailsBox.innerHTML = state.adminUsersCache.map(u => `
      <div class="admin-row-item">
        <span><strong>${u.email}</strong></span>
        <span>${(u.sessions || []).join(", ")}</span>
      </div>
    `).join("") || "<p>No emails saved yet.</p>";

    const sessionsBox = document.getElementById("admin-sessions-list");
    sessionsBox.innerHTML = (res.sessions || []).map(s => `
      <div class="admin-row-item">
        <span><strong>${s.secretCode}</strong> • ${s.partner1Email} ↔ ${s.partner2Email} (${s.status})</span>
        <button class="secondary-btn small-btn" onclick="adminTriggerResend('${s.fileName}')">Resend Strip</button>
      </div>
    `).join("") || "<p>No sessions yet.</p>";
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

window.adminTriggerResend = async function(fileName) {
  const statusEl = document.getElementById("admin-status-msg");
  statusEl.textContent = "Re-sending strip for " + fileName + "...";
  try {
    const res = await callBackend({
      action: "admin_resend_strip",
      adminToken: state.adminToken,
      fileName: fileName
    });
    statusEl.textContent = res.message;
  } catch (err) {
    statusEl.textContent = err.message;
  }
};

async function handleAdminBroadcast() {
  const subject = document.getElementById("broadcast-subject").value.trim();
  const htmlMessage = document.getElementById("broadcast-message").value.trim();
  const statusEl = document.getElementById("admin-status-msg");

  if (!subject || !htmlMessage) {
    statusEl.textContent = "Please enter both a subject and message.";
    return;
  }

  statusEl.textContent = "Sending broadcast announcement to all saved user Gmails...";
  try {
    const res = await callBackend({
      action: "admin_broadcast",
      adminToken: state.adminToken,
      subject,
      htmlMessage
    });
    statusEl.textContent = res.message;
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

/* ============================================================================
   10. EVENT LISTENERS INITIALIZATION
   ============================================================================ */

document.addEventListener("DOMContentLoaded", () => {
  createAutumnParticles();
  initMusicAndLyrics();
  checkIncomingUrlCode();

  document.getElementById("enter-booth-btn").addEventListener("click", () => {
    showScreen("screen-auth");
  });

  document.getElementById("send-otp-btn").addEventListener("click", handleSendUserOtp);
  document.getElementById("verify-otp-btn").addEventListener("click", handleVerifyUserOtp);

  document.getElementById("snap-pose-btn").addEventListener("click", () => {
    runCountdownAndSnap(state.currentPoseIndex);
  });

  document.getElementById("auto-5-poses-btn").addEventListener("click", autoShootAll5Poses);

  document.getElementById("flip-mirror-btn").addEventListener("click", () => {
    state.isMirrored = !state.isMirrored;
    document.getElementById("webcam-video").classList.toggle("mirrored", state.isMirrored);
  });

  // Upload Photo Fallback per pose
  document.getElementById("upload-pose-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = 640;
        c.height = 480;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, 640, 480);
        savePoseToSlot(state.currentPoseIndex, c.toDataURL("image/jpeg", 0.85));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("finish-poses-btn").addEventListener("click", handleFinishPoses);

  document.getElementById("copy-link-btn").addEventListener("click", () => {
    const input = document.getElementById("shareable-link-input");
    input.select();
    navigator.clipboard.writeText(input.value);
    document.getElementById("copy-link-btn").textContent = "Copied! ✨";
    setTimeout(() => {
      document.getElementById("copy-link-btn").textContent = "Copy Link";
    }, 2200);
  });

  document.getElementById("submit-final-strip-btn").addEventListener("click", handleSubmitFinalStrip);

  // Footer Modal Triggers
  document.getElementById("open-recover-modal-btn").addEventListener("click", () => openModal("modal-recover"));
  document.getElementById("open-admin-modal-btn").addEventListener("click", () => openModal("modal-admin"));

  document.getElementById("recover-send-otp-btn").addEventListener("click", handleRecoverSendOtp);
  document.getElementById("recover-submit-btn").addEventListener("click", handleRecoverSubmit);

  document.getElementById("admin-send-otp-btn").addEventListener("click", handleAdminSendOtp);
  document.getElementById("admin-verify-btn").addEventListener("click", handleAdminVerify);
  document.getElementById("send-broadcast-btn").addEventListener("click", handleAdminBroadcast);

  document.getElementById("copy-all-emails-btn").addEventListener("click", () => {
    const allEmails = state.adminUsersCache.map(u => u.email).join(", ");
    navigator.clipboard.writeText(allEmails);
    document.getElementById("copy-all-emails-btn").textContent = "✅ Copied!";
    setTimeout(() => {
      document.getElementById("copy-all-emails-btn").textContent = "📋 Copy All Emails";
    }, 2000);
  });
});
