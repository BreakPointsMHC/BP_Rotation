const HOLD_TIME = 2000;
const TRACKING_TIMEOUT = 750;
const STOP_GRACE_TIME = 300;

function classifyPose(pose, width = 640, height = 480) {
  let points = pose && pose.keypoints;
  function getJoint(index) {
    let point = points && points[index];
    if (
      !point ||
      !(point.confidence > 0.4) ||
      !Number.isFinite(point.x) ||
      !Number.isFinite(point.y)
    ) {
      return null;
    }
    if (point.x < 0 || point.x > width || point.y < 0 || point.y > height) {
      return null;
    }
    return point;
  }
  let leftShoulder = getJoint(11);
  let rightShoulder = getJoint(12);
  let empty = { present: false, start: false, exit: false, points: [] };
  if (!leftShoulder || !rightShoulder) {
    return empty;
  }
  let shoulderWidth = Math.hypot(
    leftShoulder.x - rightShoulder.x,
    leftShoulder.y - rightShoulder.y
  );
  if (shoulderWidth < width * 0.06) {
    return empty;
  }
  let leftElbow = getJoint(13);
  let rightElbow = getJoint(14);
  let leftHand = getJoint(15);
  let rightHand = getJoint(16);
  let result = {
    present: true,
    start: false,
    exit: false,
    size: shoulderWidth,
    points: [
      leftShoulder,
      rightShoulder,
      leftElbow,
      rightElbow,
      leftHand,
      rightHand,
    ],
  };
  if (!leftElbow || !rightElbow || !leftHand || !rightHand) {
    return result;
  }

  let centerX = (leftShoulder.x + rightShoulder.x) / 2;
  // Multiplying by leftSide also supports a mirrored camera.
  let leftSide = Math.sign(leftShoulder.x - rightShoulder.x);
  let distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // Smaller y means higher on the screen.
  // 🙆: hands meet above the head; bent elbows stay wide to form a circle.
  let head = getJoint(0);
  let headLimit =
    Math.min(leftShoulder.y, rightShoulder.y) - shoulderWidth * 0.75;
  if (head) {
    headLimit = Math.min(headLimit, head.y - shoulderWidth * 0.25);
  }
  let handsAboveHead = leftHand.y < headLimit && rightHand.y < headLimit;
  let handsTogether = distance(leftHand, rightHand) < shoulderWidth * 0.65;
  let handsCentered =
    Math.abs((leftHand.x + rightHand.x) / 2 - centerX) < shoulderWidth * 0.35;
  let elbowsWide =
    leftSide * (leftElbow.x - centerX) > shoulderWidth * 0.4 &&
    leftSide * (rightElbow.x - centerX) < -shoulderWidth * 0.4;
  let elbowsBelowHands =
    leftElbow.y > leftHand.y + shoulderWidth * 0.15 &&
    rightElbow.y > rightHand.y + shoulderWidth * 0.15;
  let elbowsRaised =
    leftElbow.y < leftShoulder.y + shoulderWidth * 0.15 &&
    rightElbow.y < rightShoulder.y + shoulderWidth * 0.15;
  result.start =
    handsAboveHead &&
    handsTogether &&
    handsCentered &&
    elbowsWide &&
    elbowsBelowHands &&
    elbowsRaised;

  // 🙅: forearms cross in front of the chest, with wrists above the elbows.
  function chestHeight(hand, shoulder) {
    return (
      hand.y > shoulder.y - shoulderWidth * 0.55 &&
      hand.y < shoulder.y + shoulderWidth * 0.5
    );
  }
  let handsCrossed =
    leftSide * (leftHand.x - rightHand.x) < -shoulderWidth * 0.15;
  let handsNearShoulders =
    distance(leftHand, rightShoulder) < shoulderWidth * 0.75 &&
    distance(rightHand, leftShoulder) < shoulderWidth * 0.75;
  let handsAtChest =
    chestHeight(leftHand, rightShoulder) &&
    chestHeight(rightHand, leftShoulder);
  let elbowsApart =
    leftSide * (leftElbow.x - centerX) > shoulderWidth * 0.15 &&
    leftSide * (rightElbow.x - centerX) < -shoulderWidth * 0.15;
  result.exit =
    handsCrossed &&
    handsNearShoulders &&
    handsAtChest &&
    elbowsApart &&
    elbowsBelowHands;
  return result;
}

class GestureController {
  constructor() {
    this.width = 640;
    this.height = 480;
    this.lastPoseTime = -Infinity;
    this.status = { present: false, moving: false };
    this.movementStartPoints = null;
    this.holds = {
      start: {
        startedAt: null,
        triggered: false,
        progress: 0,
        duration: HOLD_TIME,
      },
      exit: {
        startedAt: null,
        triggered: false,
        progress: 0,
        duration: HOLD_TIME,
        lastSeenAt: -Infinity,
        paused: false,
      },
    };
    this.events = { start: false, exit: false };
  }

  setSize(width, height) {
    this.width = width;
    this.height = height;
    this.movementStartPoints = null;
  }

  // Update gesture holds whenever a new pose arrives.
  observe(pose, now) {
    let trackingLost = now - this.lastPoseTime > TRACKING_TIMEOUT;
    let detected = classifyPose(pose, this.width, this.height);
    let moving = false;
    if (trackingLost || !detected.present) {
      this.movementStartPoints = null;
    }
    if (detected.present) {
      if (this.movementStartPoints) {
        for (let i = 0; i < detected.points.length; i++) {
          let point = detected.points[i];
          if (!point) {
            continue;
          }
          if (!this.movementStartPoints[i]) {
            this.movementStartPoints[i] = { x: point.x, y: point.y };
          }
          let oldPoint = this.movementStartPoints[i];
          let distance = Math.hypot(point.x - oldPoint.x, point.y - oldPoint.y);
          if (distance / detected.size > 0.1) {
            moving = true;
          }
        }
      }
      // Keep the starting points until enough movement has added up.
      if (!this.movementStartPoints || moving) {
        this.movementStartPoints = [];
        for (let point of detected.points) {
          if (point) {
            this.movementStartPoints.push({ x: point.x, y: point.y });
          } else {
            this.movementStartPoints.push(null);
          }
        }
      }
    }
    for (let name of ["start", "exit"]) {
      let hold = this.holds[name];
      // Freeze stop progress across brief tracking misses instead of restarting.
      let briefMiss =
        name === "exit" &&
        !trackingLost &&
        hold.startedAt !== null &&
        now - hold.lastSeenAt <= STOP_GRACE_TIME;
      if (!detected[name] && briefMiss) {
        hold.paused = true;
        this.events[name] = false;
        continue;
      }
      if (trackingLost || !detected[name] || (hold.paused && !briefMiss)) {
        hold.startedAt = null;
        hold.triggered = false;
        hold.progress = 0;
        hold.paused = false;
        this.events[name] = false;
      }
      if (detected[name]) {
        if (hold.startedAt === null) {
          hold.startedAt = now;
        } else if (hold.paused) {
          hold.startedAt += now - hold.lastSeenAt;
        }
        hold.lastSeenAt = now;
        hold.paused = false;
        hold.progress = Math.min(1, (now - hold.startedAt) / hold.duration);
        if (hold.progress === 1 && !hold.triggered) {
          hold.triggered = true;
          this.events[name] = true;
        }
      }
    }
    this.lastPoseTime = now;
    this.status = { present: detected.present, moving };
  }

  // Give draw() the controls, then clear one-time events.
  read(now) {
    let trackingReady = now - this.lastPoseTime <= TRACKING_TIMEOUT;
    let exit = this.holds.exit;
    let exitHolding =
      trackingReady &&
      exit.startedAt !== null &&
      (!exit.paused || now - exit.lastSeenAt <= STOP_GRACE_TIME);
    let result = {
      present: trackingReady && this.status.present,
      moving: trackingReady && this.status.moving,
      start: trackingReady && this.events.start,
      exit: trackingReady && this.events.exit,
      exitHolding,
      startProgress: trackingReady ? this.holds.start.progress : 0,
      exitProgress: exitHolding ? exit.progress : 0,
    };
    this.events = { start: false, exit: false };
    this.status.moving = false;
    return result;
  }
}

if (typeof module !== "undefined") {
  module.exports = { GestureController, classifyPose };
}
