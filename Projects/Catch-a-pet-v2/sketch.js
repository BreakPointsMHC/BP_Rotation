//Catch-a-pet v2 by lily tran (grow pets by catching falling treats with clearer user prompts)
// dec 5, 2026 version - idle treat pause,evolution world swap, 5-evolution win loop

let handPose;
let video;
let hands = [];
let landBg;
let seaBg;

let animals = ["🐝","🐛","🦆","🪿","🐰","🦊","🐻","🐼","🦁","🐷","🦧","🦃","🦚","🦜","🐿️","🦥","🐸","🐯","🐵","🐘","🦒"];
let underwaterAnimals = ["🐟","🐠","🐡","🐙","🦑","🦀","🦞","🦐","🐬","🐋","🦈","🦭"];
let mythicalAnimals = ["🦄","🐉","🦖","🦋","🦩","🦚","🧜‍♀️","👾"];
const evolutionMap = {"🐛": "🦋","🐝": "🧚","🦆": "🦢","🐰": "🦄","🐸": "🦖","🐟": "🐉","🐠": "🧜‍♀️","🐙": "👾","🦐": "🦞"};
let landTreats = ["🍎","🍓","🍒","🥕","🍉"];
let seaTreats = ["🪱","🐚","🫧","🌿"];
let confettiColors = ['#00aeef','#ec008c','#72c8b6','#f1c40f'];
let isUnderwaterMode = false;

let score = 0;
let confettiParticles = [];
let confettiTimer = 0;
let gravity;
let fallingTreats = [];
let floatingTexts = [];

// win state & inactivity reset
const TARGET_EVOLUTIONS = 5;
const WIN_DURATION = 10000; // 10s win screen before reset
const INACTIVITY_TIMEOUT = 15000; // reset after 15s with no hands
let evolvedCount = 0;
let gameWon = false;
let winStartTime = 0;
let lastHandTime = 0;

let handState = {
  Left: createInitialHandState(),
  Right: createInitialHandState()
};

function createInitialHandState() {
  return {
    animal: null,
    wasClosed: true,
    closedFrames: 0,
    isOpen: false,
    lastSeen: 0,
    x: 0,
    y: 0,
    size: 120,
    treatsEaten: 0,
    isEvolved: false
  };
}

function resetGame() {
  score = 0;
  evolvedCount = 0;
  isUnderwaterMode = false;
  gameWon = false;
  fallingTreats.length = 0;
  floatingTexts.length = 0;
  handState.Left = createInitialHandState();
  handState.Right = createInitialHandState();
  lastHandTime = millis();
}

async function setup() {
  createCanvas(windowWidth, windowHeight);
  drawingContext.miterLimit = 2;
  drawingContext.lineJoin = "round";
  strokeJoin(ROUND);
  frameRate(30);

  try {
    landBg = await loadImage("daytime_forest.jpeg");
  } catch (err) {
    console.error("landBg failed to load:", err);
  }

  try {
    seaBg = await loadImage("sea_bg.jpg");
  } catch (err) {
    console.error("seaBg failed to load:", err);
  }

  handPose = await ml5.handPose({ flipped: true });
  gravity = createVector(0, 0.4);
  video = createCapture(VIDEO, { flipped: true });
  video.size(640, 480);
  video.hide();

  handPose.detectStart(video, gotHands);

  for (let i = 0; i < 100; i++) {
    confettiParticles.push({
      position: createVector(0, 0),
      velocity: createVector(0, 0),
      color: random(confettiColors),
      size: random(8, 15),
      active: false
    });
  }

  lastHandTime = millis();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  let currentBg = isUnderwaterMode ? seaBg : landBg;
  if (currentBg) {
    image(currentBg, 0, 0, width, height);
  } else {
    background(isUnderwaterMode ? "#1b4f72" : "#2e7d32");
  }

  // auto-reset if nobody plays for 15s
  if (
    !gameWon &&
    hands.length === 0 &&
    (score > 0 || evolvedCount > 0 || isUnderwaterMode) &&
    millis() - lastHandTime > INACTIVITY_TIMEOUT
  ) {
    resetGame();
  }

  drawUI();
  displayHands();
  handleFallingTreats();
  handleConfetti();
  handleFloatingTexts();

  if (gameWon) {
    drawWinScreen();
  }
}

function drawUI() {
  push();
  drawingContext.miterLimit = 2;
  drawingContext.lineJoin = "round";
  strokeJoin(ROUND);

  // top-center prompt
  textAlign(CENTER, TOP);
  stroke(255);
  strokeWeight(4);
  fill(0);
  textSize(26);
  text(
    "✊🖐️ close & open fist for a pet! catch 5 treats to evolve & swap worlds!",
    width / 2,
    24
  );

  // top-left score & evolution counter
  textSize(26);
  textAlign(LEFT, TOP);
  text(`score: ${score}\n✨evolved: ${evolvedCount} / ${TARGET_EVOLUTIONS}`, 30, 25);

  // pulsing idle prompt when no hands are detected
  if (hands.length === 0 && !gameWon) {
    let pulseAlpha = map(sin(frameCount * 0.08), -1, 1, 140, 255);
    let pulseSize = map(sin(frameCount * 0.08), -1, 1, 30, 34);

    textAlign(CENTER, CENTER);
    textSize(pulseSize);
    stroke(0, pulseAlpha);
    strokeWeight(5);
    fill(255, pulseAlpha);
    text("✊🖐️ close & open your fist to summon a pet!", width / 2, height / 2);
  }

  pop();
}

function drawWinScreen() {
  let elapsed = millis() - winStartTime;
  let remaining = ceil((WIN_DURATION - elapsed) / 1000);

  if (frameCount % 25 === 0) {
    triggerConfetti(random(width * 0.25, width * 0.75), random(height * 0.25, height * 0.6));
  }

  push();
  drawingContext.miterLimit = 2;
  drawingContext.lineJoin = "round";
  strokeJoin(ROUND);
  textAlign(CENTER, CENTER);

  stroke(255);
  strokeWeight(7);
  fill("#ec008c");
  textSize(constrain(width * 0.04, 34, 62));
  text("🎉 pet sanctuary complete! 🎉", width / 2, height / 2 - 55);

  stroke(0);
  strokeWeight(5);
  fill(255);
  textSize(constrain(width * 0.02, 20, 32));
  text(
    `you evolved ${TARGET_EVOLUTIONS} pets! final score: ${score}`,
    width / 2,
    height / 2 + 10
  );

  fill("#f1c40f");
  textSize(constrain(width * 0.016, 16, 24));
  text(`New game starting in ${max(0, remaining)}s...`, width / 2, height / 2 + 60);
  pop();

  if (elapsed >= WIN_DURATION) {
    resetGame();
  }
}

function gotHands(results) {
  hands = results;
  if (hands.length > 0) {
    lastHandTime = millis();
  }
}

function summonNewPet(state, activeAnimals) {
  state.animal = random(activeAnimals);
  state.size = 120;
  state.treatsEaten = 0;
  state.isEvolved = false;
}

function evolvePet(state) {
  let nextPet = evolutionMap[state.animal] || random(mythicalAnimals);
  state.animal = nextPet;
  state.isEvolved = true;
  state.size = 210;
  score += 10;
  evolvedCount++;

  // swap worlds when a pet evolves
  isUnderwaterMode = !isUnderwaterMode;

  triggerConfetti(state.x, state.y);
  spawnFloatingText(
    `EVOLVED! ${nextPet} +10\n${isUnderwaterMode ? "🌊 UNDERWATER WORLD!" : "🌲 FOREST WORLD!"}`,
    state.x,
    state.y - 80,
    [236, 0, 140]
  );

  if (!gameWon && evolvedCount >= TARGET_EVOLUTIONS) {
    gameWon = true;
    winStartTime = millis();
  }
}

function displayHands() {
  handState.Left.isOpen = false;
  handState.Right.isOpen = false;

  let activeAnimals = isUnderwaterMode ? underwaterAnimals : animals;
  let now = millis();

  // filter out duplicate detections within 110px on the same hand
  let candidates = [];
  for (let h = 0; h < hands.length; h++) {
    let kp = hands[h].keypoints;
    let sx = map(kp[9].x, 0, 640, 0, width);
    let sy = map(kp[9].y, 0, 480, 0, height);

    let isDuplicate = candidates.some(c => dist(c.x, c.y, sx, sy) < 110);
    if (!isDuplicate) {
      candidates.push({ hand: hands[h], x: sx, y: sy });
    }
  }

  // match each hand to its closest existing slot so pets stay sticky
  let assigned = [];
  if (candidates.length === 1) {
    let c = candidates[0];
    let leftActive = now - handState.Left.lastSeen < 400 && handState.Left.animal;
    let rightActive = now - handState.Right.lastSeen < 400 && handState.Right.animal;

    let side = "Left";
    if (leftActive && rightActive) {
      side = dist(c.x, c.y, handState.Left.x, handState.Left.y) <= dist(c.x, c.y, handState.Right.x, handState.Right.y)
        ? "Left"
        : "Right";
    } else if (rightActive) {
      side = "Right";
    }
    assigned.push({ ...c, side });
  } else if (candidates.length >= 2) {
    let c0 = candidates[0];
    let c1 = candidates[1];
    let d0Left = dist(c0.x, c0.y, handState.Left.x, handState.Left.y) + dist(c1.x, c1.y, handState.Right.x, handState.Right.y);
    let d0Right = dist(c0.x, c0.y, handState.Right.x, handState.Right.y) + dist(c1.x, c1.y, handState.Left.x, handState.Left.y);

    if (d0Left <= d0Right) {
      assigned.push({ ...c0, side: "Left" });
      assigned.push({ ...c1, side: "Right" });
    } else {
      assigned.push({ ...c0, side: "Right" });
      assigned.push({ ...c1, side: "Left" });
    }
  }

  for (let item of assigned) {
    let currentHand = item.hand;
    let side = item.side;
    let state = handState[side];
    if (!state) continue;

    let keypoints = currentHand.keypoints;
    let tipDistance = dist(keypoints[12].x, keypoints[12].y, keypoints[0].x, keypoints[0].y);
    let baseDistance = dist(keypoints[9].x, keypoints[9].y, keypoints[0].x, keypoints[0].y);

    if (tipDistance < baseDistance * 0.95) {
      state.closedFrames++;
    } else {
      state.closedFrames = 0;
    }
    let isHandClosed = state.closedFrames >= 4;

    if (state.wasClosed && !isHandClosed) {
      summonNewPet(state, activeAnimals);
    }

    // snap if hand just reappeared, otherwise smooth gently
    if (now - state.lastSeen > 200) {
      state.x = item.x;
      state.y = item.y;
    } else {
      state.x = lerp(state.x, item.x, 0.7);
      state.y = lerp(state.y, item.y, 0.7);
    }

    state.wasClosed = isHandClosed;
    state.isOpen = !isHandClosed;
    state.lastSeen = now;
  }

  // draw active hands (120ms buffer if a frame drops)
  for (let side of ["Left", "Right"]) {
    let state = handState[side];
    if (now - state.lastSeen > 120) continue;

    if (!state.wasClosed && state.animal) {
      noStroke();
      textSize(state.size);
      textAlign(CENTER, CENTER);
      text(state.animal, state.x, state.y);

      let labelY = state.y + state.size * 0.55;
      textSize(20);
      stroke(0);
      strokeWeight(4);

      if (!state.isEvolved) {
        let treatIcon = isUnderwaterMode ? "🫧" : "🍎";
        fill("#ffffff");
        text(`${treatIcon}Treats: ${state.treatsEaten} / 5${treatIcon}`, state.x, labelY);
      } else {
        fill("#f1c40f");
        text("MAX!! Close & open fist for new pet ✊🖐️", state.x, labelY);
      }
    } else if (state.wasClosed) {
      textSize(22);
      textAlign(CENTER, CENTER);
      stroke(0);
      strokeWeight(4);
      fill(255);
      text("🖐️ Open hand for new pet!", state.x, state.y);
    }
  }
}

function handleFallingTreats() {
  // pause & clear treats when nobody is at the screen or during win screen
  if (hands.length === 0 || gameWon) {
    if (fallingTreats.length > 0) fallingTreats.length = 0;
    return;
  }

  // spawn treats every ~1s (up to 5 on screen)
  if (frameCount % 32 === 0 && fallingTreats.length < 5) {
    let pool = isUnderwaterMode ? seaTreats : landTreats;
    fallingTreats.push({
      emoji: random(pool),
      x: random(100, width - 100),
      y: -40,
      speedY: random(4, 6.5),
      wobbleOffset: random(TWO_PI)
    });
  }

  for (let i = fallingTreats.length - 1; i >= 0; i--) {
    let t = fallingTreats[i];
    t.y += t.speedY;
    let drawX = t.x + sin(frameCount * 0.08 + t.wobbleOffset) * 1.5;

    noStroke();
    textSize(55);
    textAlign(CENTER, CENTER);
    text(t.emoji, drawX, t.y);

    let caught = false;
    for (let side of ["Left", "Right"]) {
      let state = handState[side];
      if (state.isOpen && state.animal && !state.isEvolved) {
        if (dist(drawX, t.y, state.x, state.y) < state.size * 0.55) {
          caught = true;
          state.treatsEaten++;
          state.size += 18;
          score += 1;

          if (state.treatsEaten >= 5) {
            evolvePet(state);
          } else {
            spawnFloatingText(`YUM! +1`, state.x, state.y - 60, [46, 204, 113]);
          }
          break;
        }
      }
    }
    if (caught || t.y > height + 60) {
      fallingTreats.splice(i, 1);
    }
  }
}

function triggerConfetti(originX, originY) {
  confettiTimer = 60;
  for (let p of confettiParticles) {
    p.position.set(originX, originY);
    p.velocity.set(random(-12, 12), random(-15, -5));
    p.color = random(confettiColors);
    p.active = true;
  }
}

function spawnFloatingText(message, x, y, rgb) {
  // cap floating texts at 10 to prevent unbounded growth
  if (floatingTexts.length >= 10) floatingTexts.shift();
  floatingTexts.push({
    text: message,
    x: x,
    y: y,
    alpha: 255,
    rgb: rgb
  });
}

function handleFloatingTexts() {
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    let ft = floatingTexts[i];
    push();
    drawingContext.miterLimit = 2;
    drawingContext.lineJoin = "round";
    textSize(34);
    textAlign(CENTER, CENTER);
    stroke(255, ft.alpha);
    strokeWeight(5);
    fill(ft.rgb[0], ft.rgb[1], ft.rgb[2], ft.alpha);
    text(ft.text, ft.x, ft.y);
    pop();

    ft.y -= 2.5;
    ft.alpha -= 6;
    if (ft.alpha <= 0) {
      floatingTexts.splice(i, 1);
    }
  }
}

function handleConfetti() {
  if (confettiTimer > 0) {
    noStroke();
    for (let p of confettiParticles) {
      if (p.active) {
        fill(p.color);
        ellipseMode(CENTER);
        ellipse(p.position.x, p.position.y, p.size, p.size);
        p.velocity.add(gravity);
        p.position.add(p.velocity);
      }
    }
    confettiTimer--;
  } else {
    for (let p of confettiParticles) {
      p.active = false;
    }
  }
}