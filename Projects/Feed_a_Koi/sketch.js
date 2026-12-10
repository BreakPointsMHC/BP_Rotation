// feed a koi by lily tran
//dec 9 2026 version: feedback ripples for the fish; balanced pacing for feeding; bigger instruction text
let mr = 0.01;
let video;
let pondBg;
let handPose;
let hands = [];
let vehicles = [];
let food = [];
let poison = [];
let ripples = [];
let debug;
let wasPinching = { Left: false, Right: false };

// win state settings
const TARGET_KOI = 50;
const WIN_DURATION = 10000; // 10s in ms
let gameWon = false;
let winStartTime = 0;

function preload() {
  handPose = ml5.handPose();
  pondBg = loadImage("top-view-pond.avif");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  drawingContext.miterLimit = 2;
  drawingContext.lineJoin = "round";
  strokeJoin(ROUND);

  video = createCapture(VIDEO);
  video.size(640, 480);
  video.hide();

  handPose.detectStart(video, gotHands);

  resetPond();
}

function resetPond() {
  vehicles = [];
  food = [];
  poison = [];
  ripples = [];
  gameWon = false;

  for (let i = 0; i < 2; i++) {
    vehicles.push(new Vehicle(random(width), random(height)));
  }
  for (let i = 0; i < 10; i++) {
    food.push(createVector(random(width), random(height)));
  }
  for (let i = 0; i < 8; i++) {
    poison.push(createVector(random(width), random(height)));
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function gotHands(results) {
  hands = results;
}

function draw() {
  image(pondBg, 0, 0, width, height);

  // dark overlay for the text to be clear
  fill(15, 30, 45, 80);
  noStroke();
  rectMode(CORNER);
  rect(0, 0, width, height);

  handleHands();
  handleRipples();

  // ambient food & poison trickle (keeps idle pond alive without self-winning)
  if (random(1) < 0.015 && food.length < 15) {
    food.push(createVector(random(width), random(height)));
  }
  if (random(1) < 0.006 && poison.length < 12) {
    poison.push(createVector(random(width), random(height)));
  }

  // draw food
  fill(100, 255, 120);
  noStroke();
  for (let f of food) {
    circle(f.x, f.y, 16);
  }

  // draw poison
  fill(255, 70, 70);
  noStroke();
  for (let p of poison) {
    circle(p.x, p.y, 16);
  }

  // update & draw koi
  for (let i = vehicles.length - 1; i >= 0; i--) {
    let v = vehicles[i];
    v.boundaries();
    v.behaviors(food, poison);
    v.update();
    v.display();
    let newVehicle = v.clone();
    if (newVehicle !== null && vehicles.length < 60) {
      vehicles.push(newVehicle);
    }

    if (v.dead()) {
      food.push(createVector(v.position.x, v.position.y));
      vehicles.splice(i, 1);
    }
  }

  if (vehicles.length < 5) {
    vehicles.push(new Vehicle(random(width), random(height)));
  }

  // trigger win state at TARGET_KOI
  if (!gameWon && vehicles.length >= TARGET_KOI) {
    gameWon = true;
    winStartTime = millis();
  }

  drawInstructions();

  if (gameWon) {
    drawWinScreen();
  }
}

function handleHands() {
  for (let hand of hands) {
    let side = hand.handedness || "Left";
    let thumb = hand.keypoints[4];
    let index = hand.keypoints[8];
    let wrist = hand.keypoints[0];
    let midKnuckle = hand.keypoints[9];

    // normalize pinch threshold against hand size so depth doesn't break detection
    let pinchDist = dist(thumb.x, thumb.y, index.x, index.y);
    let handScale = dist(wrist.x, wrist.y, midKnuckle.x, midKnuckle.y);
    let isPinching = pinchDist < handScale * 0.45;
    let thumbX = map(thumb.x, 0, 640, width, 0);
    let thumbY = map(thumb.y, 0, 480, 0, height);
    let indexX = map(index.x, 0, 640, width, 0);
    let indexY = map(index.y, 0, 480, 0, height);

    let midX = (thumbX + indexX) / 2;
    let midY = (thumbY + indexY) / 2;

    if (isPinching) {
      // drop a burst of 5 pellets on initial pinch and steady trickle if held
      if (!wasPinching[side] || frameCount % 7 === 0) {
        if (food.length < 150) {
          let count = !wasPinching[side] ? 5 : 2;
          for (let i = 0; i < count; i++) {
            food.push(createVector(midX + random(-24, 24), midY + random(-24, 24)));
          }
          ripples.push({ x: midX, y: midY, r: 10, alpha: 220, col: [100, 255, 120] });
        }
      }

      fill(100, 255, 120, 220);
      noStroke();
      circle(midX, midY, 26);
    } else {
      // water ripple
      if (frameCount % 15 === 0) {
        ripples.push({ x: indexX, y: indexY, r: 5, alpha: 120, col: [150, 210, 255] });
      }
      // draw pinch between thumb and index finger
      stroke(255, 255, 255, 90);
      strokeWeight(2);
      line(thumbX, thumbY, indexX, indexY);
      noStroke();
      fill(255, 255, 255, 160);
      circle(thumbX, thumbY, 14);
      circle(indexX, indexY, 14);
    }
    wasPinching[side] = isPinching;
  }
}

function handleRipples() {
  noFill();
  for (let i = ripples.length - 1; i >= 0; i--) {
    let rp = ripples[i];
    stroke(rp.col[0], rp.col[1], rp.col[2], rp.alpha);
    strokeWeight(2);
    circle(rp.x, rp.y, rp.r);

    rp.r += 3.5;
    rp.alpha -= 6;
    if (rp.alpha <= 0) {
      ripples.splice(i, 1);
    }
  }
}

function drawInstructions() {
  push();

  // top headline + subline
  noStroke();
  textAlign(CENTER, TOP);

  fill(255);
  textStyle(BOLD);
  textSize(34);
  text(
    "pinch 🤏 to feed the koi (🟢) & lure them away from poison (🔴)",
    width / 2,
    20
  );

  fill(210, 230, 245);
  textStyle(NORMAL);
  textSize(24);
  text(
    "tips: hungry or poisoned koi fade away! well-fed koi multiply",
    width / 2,
    68
  );

  // top-left counter
  textAlign(LEFT, TOP);
  fill(255);
  textStyle(BOLD);
  textSize(22);
  text(`🐟 # of Koi: ${vehicles.length}`, 30, 25);

  // bottom
  let subSize = 24;
  let botBoxW = constrain(width * 0.56, 440, 840);
  let botBoxH = subSize * 4.2;
  let botBoxY = height - botBoxH * 0.85;

  textAlign(CENTER, CENTER);
  textSize(subSize);
  noStroke();
  fill(255);
  text(
    `goal: grow pond to ${TARGET_KOI} Koi (${vehicles.length}/${TARGET_KOI})`,
    width / 2,
    botBoxY - subSize * 0.55
  );

  // Progress bar
  let barW = botBoxW * 0.75;
  let barH = 14;
  let barY = botBoxY + subSize * 0.65;
  let progress = constrain(vehicles.length / TARGET_KOI, 0, 1);

  rectMode(CORNER);
  noStroke();
  fill(255, 255, 255, 50);
  rect(width / 2 - barW / 2, barY, barW, barH, 6);

  fill(100, 255, 140, 230);
  rect(width / 2 - barW / 2, barY, barW * progress, barH, 6);

  pop();
}

function drawWinScreen() {
  let elapsed = millis() - winStartTime;
  let remaining = ceil((WIN_DURATION - elapsed) / 1000);

  if (frameCount % 10 === 0) {
    ripples.push({
      x: random(width * 0.2, width * 0.8),
      y: random(height * 0.2, height * 0.8),
      r: 10,
      alpha: 200,
      col: [255, 215, 90]
    });
  }

  push();
  textAlign(CENTER, CENTER);
  rectMode(CENTER);

  let cardW = constrain(width * 0.5, 400, 720);
  let cardH = constrain(height * 0.32, 220, 320);

  fill(15, 28, 45, 230);
  stroke(255, 215, 100, 180);
  strokeWeight(3);
  rect(width / 2, height / 2, cardW, cardH, 24);

  noStroke();
  fill(255, 225, 120);
  textStyle(BOLD);
  textSize(constrain(width * 0.032, 26, 48));
  text("yay! pond is thriving!", width / 2, height / 2 - cardH * 0.2);

  fill(255);
  textStyle(NORMAL);
  textSize(constrain(width * 0.016, 15, 24));
  text("you helped the koi school evolve and reach " + TARGET_KOI + " fish!", width / 2, height / 2 + cardH * 0.04);

  fill(180, 215, 240);
  textSize(constrain(width * 0.013, 13, 19));
  text("starting a new pond in " + max(0, remaining) + "s...", width / 2, height / 2 + cardH * 0.28);

  pop();

  if (elapsed >= WIN_DURATION) {
    resetPond();
  }
}

class Vehicle {
  constructor(x, y, dna) {
    this.acceleration = createVector(0, 0);
    this.velocity = createVector(0, -2);
    this.position = createVector(x, y);
    this.r = 4;
    this.maxspeed = 5;
    this.maxforce = 0.5;
    this.health = 1;
    this.foodEaten = 0;

    this.dna = [];
    if (dna === undefined) {
      this.dna[0] = random(0.2, 2);   //biased to seek food
      this.dna[1] = random(-2, 0.5);  // biased to avoid poison
      this.dna[2] = random(40, 140);  //wider food perception
      this.dna[3] = random(20, 100);
    } else {
      this.dna[0] = dna[0] + (random(1) < mr ? random(-0.1, 0.1) : 0);
      this.dna[1] = dna[1] + (random(1) < mr ? random(-0.1, 0.1) : 0);
      this.dna[2] = dna[2] + (random(1) < mr ? random(-10, 10) : 0);
      this.dna[3] = dna[3] + (random(1) < mr ? random(-10, 10) : 0);
    }
  }

  update() {
    this.health = constrain(this.health - 0.0016, -0.1, 1);
    this.velocity.add(this.acceleration);
    this.velocity.limit(this.maxspeed);
    this.position.add(this.velocity);
    this.acceleration.mult(0);
  }

  applyForce(force) {
    this.acceleration.add(force);
  }

  behaviors(good, bad) {
    const steerG = this.eat(good, 0.35, this.dna[2]);
    const steerB = this.eat(bad, -0.35, this.dna[3]);

    steerG.mult(this.dna[0]);
    steerB.mult(this.dna[1]);

    this.applyForce(steerG);
    this.applyForce(steerB);
  }

  clone() {
    if (this.foodEaten >= 4) {
      this.foodEaten = 0;
      ripples.push({
        x: this.position.x,
        y: this.position.y,
        r: 12,
        alpha: 230,
        col: [255, 215, 90]
      });
      return new Vehicle(this.position.x, this.position.y, this.dna);
    }
    return null;
  }

  eat(list, nutrition, perception) {
    let record = Infinity;
    let closest = null;

    for (let i = list.length - 1; i >= 0; i--) {
      const d = this.position.dist(list[i]);

      if (d < this.maxspeed + 18) {
        list.splice(i, 1);
        this.health = constrain(this.health + nutrition, -0.1, 1);
        if (nutrition > 0) {
          this.foodEaten++;
        } else {
          ripples.push({
            x: this.position.x,
            y: this.position.y,
            r: 12,
            alpha: 230,
            col: [255, 70, 70]
          });
        }
      } else if (d < record && d < perception) {
        record = d;
        closest = list[i];
      }
    }

    if (closest !== null) {
      return this.seek(closest);
    }

    return createVector(0, 0);
  }

  seek(target) {
    const desired = p5.Vector.sub(target, this.position);
    desired.setMag(this.maxspeed);
    const steer = p5.Vector.sub(desired, this.velocity);
    steer.limit(this.maxforce);
    return steer;
  }

  dead() {
    return this.health < 0;
  }

  display() {
    const angle = this.velocity.heading() + PI / 2;

    push();
    translate(this.position.x, this.position.y);
    rotate(angle);
    scale(2.4);

    if (debug && debug.checked()) {
      strokeWeight(3);
      stroke(0, 255, 0);
      noFill();
      line(0, 0, 0, -this.dna[0] * 25);
      strokeWeight(1.5);
      ellipse(0, 0, this.dna[2] * 2);
      stroke(255, 0, 0);
      line(0, 0, 0, -this.dna[1] * 25);
      ellipse(0, 0, this.dna[3] * 2);
    }

    const org = color("#D94E34");
    const blu = color("#2E4B71");
    const col = lerpColor(blu, org, constrain(this.health, 0, 1));

    fill(col);
    stroke(col);
    strokeWeight(1);

    ellipse(0, 0, 15, 30);
    triangle(-5, 15, 5, 15, 0, 25);
    triangle(-8, 5, -8, -5, -12, 0);
    triangle(8, 5, 8, -5, 12, 0);

    pop();
  }

  boundaries() {
    const d = 25;
    let desired = null;
    if (this.position.x < d) {
      desired = createVector(this.maxspeed, this.velocity.y);
    } else if (this.position.x > width - d) {
      desired = createVector(-this.maxspeed, this.velocity.y);
    }
    if (this.position.y < d) {
      desired = createVector(this.velocity.x, this.maxspeed);
    } else if (this.position.y > height - d) {
      desired = createVector(this.velocity.x, -this.maxspeed);
    }
    if (desired !== null) {
      desired.normalize();
      desired.mult(this.maxspeed);
      const steer = p5.Vector.sub(desired, this.velocity);
      steer.limit(this.maxforce);
      this.applyForce(steer);
    }
  }
}