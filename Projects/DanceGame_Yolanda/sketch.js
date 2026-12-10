const playlistEntries = [
  {
    title: "Dance 01",
    video: "dances/dance-01.mp4",
    poses: "dances/dance-01.json",
  },
  {
    title: "Dance 02",
    video: "dances/dance-02.mp4",
    poses: "dances/dance-02.json",
  },
  {
    title: "Dance 03",
    video: "dances/dance-03.mp4",
    poses: "dances/dance-03.json",
  },
  {
    title: "Dance 04",
    video: "dances/dance-04.mp4",
    poses: "dances/dance-04.json",
  },
  {
    title: "Dance 05",
    video: "dances/dance-05.mp4",
    poses: "dances/dance-05.json",
  },
];

let video;
let cameraWidth = 640;
let cameraHeight = 480;
let bodyPose;
let poses = [];

let tracks = [];
let game;
let gestures;
let playback;
let referenceVideo;

let scorer = null;
let score = null;
let overallScore = null;
let displayScore = null;
let lastPoseTime = -Infinity;
let playerFrameValid = false;

let cameraError = false;
let statusText = "Loading…";
let detailText = "";
let blockedPreview = false;
let controls = { present: false };

// p5 setup and main loop
function preload() {
  if (window.location.protocol === "file:") {
    return;
  }
  bodyPose = ml5.bodyPose("BlazePose", { flipped: false });
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  gestures = new GestureController();
  playback = new PlaybackController();
  if (window.location.protocol === "file:") {
    showMessage("Open Start.command to play", "Run it from the game folder.");
    return;
  }
  // A click can retry blocked playback; gestures control the game.
  document.addEventListener("pointerdown", resumePlayback);
  // Return to the title screen when the page is hidden.
  document.addEventListener("visibilitychange", pageVisibilityChanged);
  video = createVideo([]);
  video.size(640, 480);
  video.hide();
  startCamera();
  loadPlaylist();
}

function draw() {
  background(0);
  let now = millis();
  drawCamera();
  drawReference();
  if (document.hidden) {
    return;
  }
  if (game) {
    controls = gestures.read(now);
    let event = game.update(now, controls);
    if (event === "prepare") {
      prepareGame();
    }
    if (event === "play" || event === "next") {
      startPlayback(true);
    }
    if (event === "ready") {
      returnToReady();
    }
  }
  drawUI(now);
}

function gotPoses(results) {
  poses = Array.isArray(results) ? results : [];
  lastPoseTime = millis();
  let pose = poses.length ? poses[0] : null;
  gestures.observe(pose, lastPoseTime);
  if (game && game.state === "playing" && scorer) {
    playerFrameValid = false;
    if (pose) {
      let copied = JSON.parse(
        JSON.stringify({
          keypoints: pose.keypoints,
          keypoints3D: pose.keypoints3D || null,
        })
      );
      let checked = scorer.preparePoseFrames(
        [{ time: 0, pose: copied }],
        "3d",
        true,
        scorer.settings
      );
      playerFrameValid = checked[0].valid;
      // Score once per new detection, using the video's actual playback time.
      scorer.recordPose(copied, referenceVideo.elt.currentTime);
      score = scorer.score;
      overallScore = scorer.getOverall();
    }
  }
}

// Game flow
function prepareGame() {
  playback.cancel();
  resetScores();
  referenceVideo = currentTrack().media;
  referenceVideo.elt.pause();
  referenceVideo.elt.currentTime = 0;
}

async function startPlayback(newRound = true) {
  let track = currentTrack();
  if (!track) {
    return;
  }
  referenceVideo = track.media;
  if (newRound) {
    resetScores();
    scorer = createGameScorer(track.frames, DanceScorer);
  }
  game.state = "starting";
  let result = await playback.play(track.media.elt, newRound);
  if (result.cancelled) {
    return;
  }
  if (result.ok) {
    game.played(millis());
  } else {
    game.state = "blocked";
  }
}

function returnToReady(preview = true) {
  if (!game) {
    return;
  }
  playback.cancel();
  game.reset();
  resetScores();
  if (preview) {
    playPreview(true);
  }
}

function videoEnded(track) {
  if (!game || currentTrack() !== track) {
    return;
  }
  if (game.state === "ready") {
    if (game.previewEnded()) {
      playPreview(true);
    }
  } else if (game.state === "playing") {
    if (scorer) {
      scorer.finish(track.media.elt.duration);
      overallScore = scorer.getOverall();
    }
    score = null;
    displayScore = null;
    game.ended(millis(), overallScore);
  }
}

async function playPreview(fromStart) {
  let track = currentTrack();
  if (!track || document.hidden) {
    return;
  }
  referenceVideo = track.media;
  blockedPreview = false;
  let result = await playback.play(track.media.elt, fromStart);
  if (result.cancelled) {
    return;
  }
  if (!result.ok) {
    blockedPreview = true;
  }
}

function currentTrack() {
  return game && tracks[game.index];
}

function resetScores() {
  scorer = null;
  score = null;
  overallScore = null;
  displayScore = null;
  playerFrameValid = false;
}

function resumePlayback() {
  if (!game) {
    return;
  }
  if (game.state === "ready" && blockedPreview) {
    playPreview(false);
  } else if (game.state === "blocked") {
    startPlayback(false);
  }
}

function pageVisibilityChanged() {
  if (document.hidden && game) {
    returnToReady(false);
  } else if (game && game.state === "ready") {
    playPreview(false);
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// Control rounds and automatic return to the start screen.
class DanceSession {
  constructor(count) {
    this.count = count;
    this.index = 0;
    this.lastMotion = 0;
    this.reset();
  }

  get active() {
    return this.state !== "ready";
  }

  start(now) {
    if (this.active || this.count === 0) {
      return false;
    }
    this.state = "countdown";
    this.countdownEndsAt = now + 3000;
    this.missingSince = null;
    return true;
  }

  played(now) {
    this.state = "playing";
    this.lastMotion = now;
    this.result = null;
    this.resultPausedSince = null;
    this.resultReleaseSince = null;
  }

  ended(now, result) {
    if (this.state !== "playing") {
      return;
    }
    this.state = "results";
    this.result = result;
    this.resultPausedSince = null;
    this.resultReleaseSince = null;
    this.countdownEndsAt = now + 5000;
  }

  reset() {
    this.state = "ready";
    this.countdownEndsAt = 0;
    this.missingSince = null;
    this.result = null;
    this.resultPausedSince = null;
    this.resultReleaseSince = null;
  }

  previewEnded() {
    if (this.active || this.count === 0) {
      return false;
    }
    this.index = (this.index + 1) % this.count;
    return true;
  }

  inactiveCountdown(now) {
    let elapsed = now - this.lastMotion;
    return this.state === "playing" && elapsed >= 15000
      ? Math.max(0, Math.ceil((20000 - elapsed) / 1000))
      : null;
  }

  update(now, input = {}) {
    if (!this.active) {
      if (input.start && input.present && this.start(now)) {
        return "prepare";
      }
      return null;
    }
    if (input.exit) {
      this.reset();
      return "ready";
    }
    if (input.present) {
      this.missingSince = null;
    } else if (this.missingSince === null) {
      this.missingSince = now;
    }
    if (this.missingSince !== null && now - this.missingSince >= 5000) {
      this.reset();
      return "ready";
    }
    if (this.state === "playing") {
      if (input.moving) {
        this.lastMotion = now;
      }
      if (now - this.lastMotion >= 20000) {
        this.reset();
        return "ready";
      }
    }
    if (this.state === "countdown" && now >= this.countdownEndsAt) {
      this.state = "starting";
      return "play";
    }
    if (this.state === "results") {
      // Pause as soon as the stop pose is detected, even at zero hold progress.
      if (input.exitHolding) {
        if (this.resultPausedSince === null) {
          this.resultPausedSince = now;
        }
        this.resultReleaseSince = null;
        return null;
      }
      if (this.resultPausedSince !== null) {
        // A missed frame must not hand control straight back to auto-advance.
        if (!input.present) {
          this.resultReleaseSince = null;
          return null;
        }
        if (this.resultReleaseSince === null) {
          this.resultReleaseSince = now;
        }
        if (now - this.resultReleaseSince < 1000) {
          return null;
        }
        this.countdownEndsAt =
          now + Math.max(1000, this.countdownEndsAt - this.resultPausedSince);
        this.resultPausedSince = null;
        this.resultReleaseSince = null;
      }
      if (now >= this.countdownEndsAt) {
        this.index = (this.index + 1) % this.count;
        this.state = "starting";
        return "next";
      }
    }
    return null;
  }
}

// Draw the videos and interface
function drawCamera() {
  if (!video || video.elt.readyState < 2) {
    return;
  }
  let box = fitRect(cameraWidth, cameraHeight, 0, 0, width / 2, height);
  push();
  translate(box.x + box.w, box.y);
  scale(-box.w / cameraWidth, box.h / cameraHeight);
  image(video, 0, 0, cameraWidth, cameraHeight);
  pop();
}

function drawReference() {
  if (!referenceVideo || referenceVideo.elt.readyState < 2) {
    return;
  }
  let element = referenceVideo.elt;
  let box = fitRect(
    element.videoWidth,
    element.videoHeight,
    width / 2,
    0,
    width / 2,
    height
  );
  if (box) {
    image(referenceVideo, box.x, box.y, box.w, box.h);
  }
}

// Draw the interface on the p5 canvas.
function drawUI(now) {
  if (!game) {
    drawOverlay([{ text: statusText, size: 46 }], "", 0, detailText);
    return;
  }
  if (cameraError) {
    drawOverlay(
      [{ text: "Camera unavailable", size: 46 }],
      "",
      0,
      "Allow camera access, then reload."
    );
    return;
  }

  let state = game.state;
  let stopping = state === "playing" && controls.exitProgress >= 0.1;
  if (state === "ready") {
    if (blockedPreview) {
      drawOverlay([{ text: "Tap to enable playback", size: 46 }]);
    } else {
      drawOverlay(
        [{ text: "Ready to Dance", size: 46 }],
        "🙆",
        controls.startProgress,
        "Hold 2 seconds to start"
      );
    }
  } else if (state === "countdown") {
    let number = Math.max(1, Math.ceil((game.countdownEndsAt - now) / 1000));
    drawOverlay([{ text: String(number), size: 160 }]);
  } else if (state === "results") {
    let nextDance =
      game.resultPausedSince !== null
        ? "Next dance paused"
        : "Next dance in " +
          Math.max(1, Math.ceil((game.countdownEndsAt - now) / 1000));
    drawOverlay(
      [
        { text: "Grade", size: 24 },
        { text: resultGrade(game.result), size: 115 },
        { text: nextDance, size: 19 },
      ],
      "🙅",
      controls.exitProgress,
      "Hold 2 seconds to stop"
    );
  } else if (state === "blocked") {
    drawOverlay([{ text: "Tap to resume", size: 46 }]);
  } else if (stopping) {
    drawOverlay([], "🙅", controls.exitProgress, "Hold 2 seconds to stop");
  } else if (state === "starting") {
    drawOverlay([]);
  }

  let tracking =
    controls.present &&
    now - lastPoseTime <= TRACKING_TIMEOUT &&
    playerFrameValid;
  let target =
    state === "playing" && tracking && Number.isFinite(score) ? score : null;
  if (target === null) {
    displayScore = null;
  } else if (displayScore === null) {
    displayScore = target;
  } else {
    // Ease the bar toward the new score instead of making it jump.
    let smoothing = 1 - Math.exp(-Math.min(deltaTime, 100) / 300);
    displayScore += (target - displayScore) * smoothing;
  }

  // Use the same timers for the warning and automatic return.
  let missing =
    game.active && game.missingSince !== null
      ? Math.max(0, Math.ceil((5000 - (now - game.missingSince)) / 1000))
      : null;
  let inactive = game.inactiveCountdown(now);
  let status = "Dancing";
  let hint = "";
  if (missing !== null) {
    let remaining = missing;
    if (inactive !== null) {
      remaining = Math.min(missing, inactive);
    }
    status = "No player detected";
    hint = "Step back into view · returning to start in " + remaining + "s";
  } else if (inactive !== null) {
    status = "Move to keep playing";
    hint = "Returning to start in " + inactive + "s";
  } else if (state === "playing" && !tracking) {
    status = "Tracking…";
  }
  if (state === "playing" || missing !== null) {
    drawMatchHUD(status, hint, state === "playing", matchLevel(displayScore));
  }
}

// Dim the camera half and center the instructions.
function drawOverlay(lines, emoji = "", progress = 0, detail = "") {
  push();
  noStroke();
  fill(0, 158);
  rect(0, 0, width / 2, height);
  textFont("Arial");
  textAlign(CENTER, CENTER);

  let sizeScale = Math.max(0.5, Math.min(width / 1280, height / 720, 1.5));
  let gap = 20 * sizeScale;
  let maxWidth = Math.max(40, width / 2 - 48);
  let rows = [];
  for (let line of lines) {
    rows.push({
      text: line.text,
      size: Math.max(14, line.size * sizeScale),
      bold: line.size >= 24,
    });
  }
  if (emoji) {
    rows.push({ emoji: emoji, height: 150 * sizeScale });
  }
  if (detail) {
    rows.push({
      text: detail,
      size: Math.max(14, 19 * sizeScale),
      bold: false,
    });
  }

  let totalHeight = Math.max(0, rows.length - 1) * gap;
  for (let row of rows) {
    if (!row.emoji) {
      textStyle(row.bold ? BOLD : NORMAL);
      textSize(row.size);
      row.lines = wrapText(row.text, maxWidth);
      row.height = row.lines.length * row.size * 1.25;
    }
    totalHeight += row.height;
  }
  let fit = Math.min(1, Math.max(1, height - 32) / Math.max(1, totalHeight));
  translate(width / 4, (height - totalHeight * fit) / 2);
  scale(fit);
  let y = 0;
  for (let row of rows) {
    if (row.emoji) {
      drawHold(row.emoji, progress, 0, y + row.height / 2, row.height);
    } else {
      textStyle(row.bold ? BOLD : NORMAL);
      textSize(row.size);
      fill(255);
      for (let i = 0; i < row.lines.length; i++) {
        text(row.lines[i], 0, y + (i + 0.5) * row.size * 1.25);
      }
    }
    y += row.height + gap;
  }
  pop();
}

// Show the real gesture hold progress around the emoji.
function drawHold(emoji, progress, x, y, diameter) {
  let value = Math.max(0, Math.min(1, progress || 0));
  push();
  noFill();
  strokeWeight(Math.max(2, diameter * 0.025));
  stroke(255, 51);
  circle(x, y, diameter);
  stroke(255);
  if (value === 1) {
    circle(x, y, diameter);
  } else if (value > 0) {
    arc(
      x,
      y,
      diameter,
      diameter,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * value
    );
  }
  noStroke();
  fill(255);
  textFont("Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif");
  textStyle(NORMAL);
  textSize(diameter * 0.65);
  textAlign(CENTER, CENTER);
  text(emoji, x, y);
  pop();
}

// Keep the status and match bar at the bottom of the camera half.
function drawMatchHUD(status, hint, showMatch, value) {
  push();
  textFont("Arial");
  textAlign(LEFT, CENTER);
  noStroke();
  let padding = Math.max(12, Math.min(28, width * 0.022));
  let maxWidth = Math.max(20, width / 2 - padding * 2);
  let statusSize = Math.max(24, Math.min(36, width * 0.024));
  let hintSize = Math.max(13, Math.min(18, width * 0.012));
  let labelSize = Math.max(14, Math.min(20, width * 0.013));
  textStyle(BOLD);
  textSize(statusSize);
  let statusLines = wrapText(status, maxWidth);
  textStyle(NORMAL);
  textSize(hintSize);
  let hintLines = hint ? wrapText(hint, maxWidth) : [];
  let panelHeight = padding * 2 + statusLines.length * statusSize * 1.25;
  if (hint) {
    panelHeight += 6 + hintLines.length * hintSize * 1.25;
  }
  if (showMatch) {
    panelHeight += 14 + labelSize * 1.25 + 16;
  }
  fill(0, 140);
  rect(0, height - panelHeight, width / 2, panelHeight);
  fill(255);
  let y = height - panelHeight + padding;
  textStyle(BOLD);
  textSize(statusSize);
  for (let line of statusLines) {
    text(line, padding, y + statusSize * 0.625);
    y += statusSize * 1.25;
  }
  textStyle(NORMAL);
  if (hint) {
    y += 6;
    textSize(hintSize);
    for (let line of hintLines) {
      text(line, padding, y + hintSize * 0.625);
      y += hintSize * 1.25;
    }
  }
  if (showMatch) {
    y += 14;
    textSize(labelSize);
    const label = value === null ? "Match" : `Match ${Math.round(value)}%`;
    text(label, padding, y + labelSize * 0.625);
    y += labelSize * 1.25 + 8;
    fill("#555");
    rect(padding, y, maxWidth, 8, 4);
    if (value !== null && value > 0) {
      let barColor = "#50c878";
      if (value < 40) {
        barColor = "#e45454";
      } else if (value < 70) {
        barColor = "#edb949";
      }
      fill(barColor);
      rect(padding, y, (maxWidth * value) / 100, 8, 4);
    }
  }
  pop();
}

// Wrap text within the camera panel, including long file names in errors.
function wrapText(message, maxWidth) {
  let lines = [];
  let line = "";
  for (let word of String(message).split(/\s+/)) {
    if (line && textWidth(line + " " + word) > maxWidth) {
      lines.push(line);
      line = "";
    }
    if (textWidth(word) > maxWidth) {
      for (let letter of word) {
        if (line && textWidth(line + letter) > maxWidth) {
          lines.push(line);
          line = "";
        }
        line += letter;
      }
    } else {
      line += (line ? " " : "") + word;
    }
  }
  if (line) {
    lines.push(line);
  }
  return lines;
}

function fitRect(sourceW, sourceH, x, y, boxW, boxH) {
  if (!(sourceW > 0 && sourceH > 0 && boxW > 0 && boxH > 0)) {
    return null;
  }
  let scale = Math.min(boxW / sourceW, boxH / sourceH);
  let w = sourceW * scale,
    h = sourceH * scale;
  return { x: x + (boxW - w) / 2, y: y + (boxH - h) / 2, w, h };
}

// These mappings affect feedback only; the scorer keeps its original values.
function matchLevel(value) {
  if (!Number.isFinite(value)) {
    return null;
  }
  return Math.max(0, Math.min(100, (value / 70) * 100));
}

function resultGrade(value) {
  if (!Number.isFinite(value)) {
    return "—";
  }
  if (value >= 70) {
    return "S";
  }
  if (value >= 60) {
    return "A";
  }
  if (value >= 50) {
    return "B";
  }
  if (value >= 40) {
    return "C";
  }
  if (value >= 30) {
    return "D";
  }
  return "F";
}

// Load the camera and dance files
async function startCamera() {
  try {
    let stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        aspectRatio: { ideal: 4 / 3 },
      },
      audio: false,
    });
    video.elt.srcObject = stream;
    video.elt.muted = true;
    video.elt.playsInline = true;
    await video.elt.play();
    // Ideal capture constraints are requests, not guaranteed output dimensions.
    cameraWidth = video.elt.videoWidth || 640;
    cameraHeight = video.elt.videoHeight || 480;
    video.size(cameraWidth, cameraHeight);
    gestures.setSize(cameraWidth, cameraHeight);
    bodyPose.detectStart(video, gotPoses);
  } catch (error) {
    cameraError = true;
  }
}

async function loadPlaylist(index = 0, failed = []) {
  try {
    let entries = playlistEntries;
    if (!Array.isArray(entries) || entries.length === 0) {
      throw Error("Empty playlist");
    }
    statusText = "Loading…";
    // Load one dance, then the next. Await inside a loop can trigger p5's loop guard.
    if (index < entries.length) {
      try {
        validateTrack(entries[index]);
        tracks.push(await loadTrack(entries[index]));
      } catch (error) {
        let entry = entries[index];
        let name = "Entry " + (index + 1);
        if (entry) {
          name = entry.title || entry.video || name;
        }
        failed.push(name + ": " + error.message);
      }
      await loadPlaylist(index + 1, failed);
      return;
    }
    if (!tracks.length) {
      throw Error(failed.join(" · ") || "No playable dances");
    }
    if (failed.length) {
      console.warn("Skipped: " + failed.join(" · "));
    }
    game = new DanceSession(tracks.length);
    playPreview(true);
  } catch (error) {
    showLoadError(error.message);
  }
}

async function loadTrack(entry) {
  let media = createVideo([]);
  media.hide();
  let element = media.elt;
  element.crossOrigin = "anonymous";
  element.playsInline = true;
  element.muted = true;
  element.preload = "auto";
  try {
    let videoReady = waitForVideo(
      element,
      "loadeddata",
      20000,
      "Cannot load " + entry.video,
      function () {
        element.src = entry.video;
        element.load();
      }
    );
    // Load the video and its pose data together.
    let loaded = await Promise.all([fetchJSON(entry.poses), videoReady]);
    let data = loaded[0];
    let checked = validatePoseData(data);
    if (!checked.ok) {
      throw Error(entry.poses + ": " + checked.message);
    }
    let lastTime = checked.frames[checked.frames.length - 1].time;
    if (
      !Number.isFinite(element.duration) ||
      Math.abs(element.duration - lastTime) > 0.3
    ) {
      throw Error("Video and JSON duration do not match");
    }
    let track = {
      title: entry.title || entry.video,
      media,
      frames: checked.frames,
    };
    element.addEventListener("ended", () => videoEnded(track));
    element.addEventListener("error", () => trackFailed(track));
    return track;
  } catch (error) {
    element.pause();
    element.removeAttribute("src");
    element.load();
    media.remove();
    throw error;
  }
}

function trackFailed(track) {
  let index = tracks.indexOf(track);
  if (index < 0) {
    return;
  }
  let selected = currentTrack();
  if (selected === track) {
    playback.cancel();
    resetScores();
  }
  tracks.splice(index, 1);
  track.media.elt.pause();
  track.media.elt.removeAttribute("src");
  track.media.elt.load();
  track.media.remove();
  if (!game) {
    return;
  }
  game.count = tracks.length;
  if (!tracks.length) {
    game = null;
    referenceVideo = null;
    showLoadError("No playable videos. Reload to retry.");
  } else if (selected === track) {
    game.index = index % tracks.length;
    game.reset();
    playPreview(true);
  } else {
    game.index = tracks.indexOf(selected);
  }
}

async function fetchJSON(path) {
  let controller = new AbortController();
  let timer = setTimeout(() => controller.abort(), 20000);
  try {
    let response = await fetch(path, { signal: controller.signal });
    if (!response.ok) {
      throw Error("HTTP " + response.status);
    }
    return await response.json();
  } catch (error) {
    let reason = controller.signal.aborted
      ? "Loading timed out"
      : error.message;
    throw Error(path + ": " + reason);
  } finally {
    clearTimeout(timer);
  }
}

function validateTrack(entry) {
  if (
    !entry ||
    typeof entry.video !== "string" ||
    !entry.video.trim() ||
    typeof entry.poses !== "string" ||
    !entry.poses.trim()
  ) {
    throw Error("Missing video or poses path");
  }
  return entry;
}

// Check reference data.
function validatePoseData(data) {
  if (!data || !Array.isArray(data.frames) || data.frames.length === 0) {
    return { ok: false, message: "No frames" };
  }
  let valid3D = 0;
  for (let i = 0; i < data.frames.length; i++) {
    let frame = data.frames[i];
    if (!frame || !Number.isFinite(frame.time) || frame.time < 0) {
      return { ok: false, message: "Bad frame time" };
    }
    if (i > 0 && frame.time <= data.frames[i - 1].time) {
      return { ok: false, message: "Frame times must increase" };
    }
    if (
      frame.pose &&
      Array.isArray(frame.pose.keypoints3D) &&
      frame.pose.keypoints3D.length >= 29
    ) {
      valid3D++;
    }
  }
  if (valid3D / data.frames.length < 0.75) {
    return { ok: false, message: "Not enough 3D pose data" };
  }
  return { ok: true, frames: data.frames };
}

// Use upper-body 3D scoring for every dance.
function createGameScorer(frames, ScorerClass) {
  return new ScorerClass(frames, {
    space: "3d",
    mode: "upper",
    mirror: true,
    confidence: 0.15,
  });
}

function showLoadError(message) {
  showMessage("Could not load dances", message);
}

function showMessage(title, detail = "") {
  statusText = title;
  detailText = detail;
}

// Video loading and playback
// Stop an old play request from restarting a video after the player leaves.
class PlaybackController {
  constructor() {
    this.requestNumber = 0;
    this.media = null;
  }

  cancel() {
    this.requestNumber++;
    if (this.media) {
      this.media.pause();
    }
  }

  async play(media, fromStart) {
    this.cancel();
    this.media = media;
    let requestNumber = this.requestNumber;
    try {
      if (fromStart && Math.abs(media.currentTime) > 0.001) {
        await waitForVideo(
          media,
          "seeked",
          8000,
          "Cannot rewind video",
          function () {
            media.currentTime = 0;
          }
        );
      }
      if (requestNumber !== this.requestNumber) {
        return { cancelled: true };
      }
      media.muted = true;
      await withTimeout(media.play(), 10000, "Playback timed out");
      if (requestNumber !== this.requestNumber) {
        return { cancelled: true };
      }
      return { ok: true };
    } catch (error) {
      if (requestNumber !== this.requestNumber) {
        return { cancelled: true };
      }
      media.pause();
      return { ok: false, error };
    }
  }
}

// Loading and rewinding both wait for a video event, or report a failure.
function waitForVideo(element, event, timeout, message, begin) {
  return new Promise((resolve, reject) => {
    let timer;
    function finish(error) {
      clearTimeout(timer);
      element.removeEventListener(event, onReady);
      element.removeEventListener("error", onError);
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    }
    let onReady = () => finish();
    let onError = () => finish(Error(message));
    element.addEventListener(event, onReady, { once: true });
    element.addEventListener("error", onError, { once: true });
    timer = setTimeout(() => finish(Error(message + ": timed out")), timeout);
    begin();
  });
}

function withTimeout(promise, ms, message) {
  return new Promise((resolve, reject) => {
    let timer = setTimeout(() => reject(new Error(message)), ms);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

if (typeof module !== "undefined") {
  module.exports = {
    DanceSession,
    PlaybackController,
    fitRect,
    validateTrack,
    validatePoseData,
    createGameScorer,
    matchLevel,
    resultGrade,
  };
}
