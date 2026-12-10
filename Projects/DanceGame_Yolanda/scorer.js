class DanceScorer {
  constructor(frames, options = {}) {
    this.armSegments = [
      [11, 13],
      [13, 15],
      [12, 14],
      [14, 16],
    ];

    this.legSegments = [
      [23, 25],
      [25, 27],
      [24, 26],
      [26, 28],
    ];

    let settings = Object.assign(
      {},
      {
        space: "2d",
        mode: "upper",
        mirror: true,
        confidence: 0.3,
        early: 0.2,
        late: 0.6,
        smoothingSeconds: 0.15,
        maxGap: 0.3,
        windowSeconds: 2,
        coverage: 0.75,
        angleFree: 15,
        angleZero: 90,
        formWeight: 0.55,
        activityNoise: 0.12,
        stillRatio: 0.15,
        amplitudeLow: 0.5,
        amplitudeHigh: 1.8,
        warpPenalty: 0.035,
        timingFree: 0.4,
        timingMaxPenalty: 5,
      },
      options
    );

    let gaps = [];
    for (let i = 1; i < frames.length; i++) {
      let gap = frames[i].time - frames[i - 1].time;
      if (gap > 0 && gap <= 0.5) gaps.push(gap);
    }
    gaps.sort((a, b) => a - b);

    let step = 0.2;
    if (gaps.length > 0) step = gaps[Math.floor(gaps.length / 2)];

    Object.assign(this, {
      settings: settings,
      reference: this.preparePoseFrames(
        frames,
        settings.space,
        false,
        settings
      ),
      step: step,
      players: [],
      matched: [],
      next: 0,
      sampleIndex: 0,
      anchor: null,
      results: [],
    });

    this.history = [];
    this.score = null;
    this.total = 0;
    this.tracked = 0;
    this.eligible = 0;
    this.skipped = 0;
  }

  recordPose(pose, time) {
    let last = this.history[this.history.length - 1];
    // Match the player sampling rate to the reference timeline.
    let minimumGap = Math.max(0.001, this.step * 0.75);
    if (!last || time >= last.time + minimumGap - 1e-8) {
      this.history.push({ time: time, pose: pose });
    }

    this.applyResults(this.update(this.history, time));

    let recent = [];
    for (let i = 0; i < this.history.length; i++) {
      if (this.history[i].time >= time - 4) {
        recent.push(this.history[i]);
      }
    }
    this.history = recent;
  }

  finish(time) {
    this.applyResults(this.update(this.history, time, true));
  }

  applyResults(results) {
    for (let i = 0; i < results.length; i++) {
      let result = results[i];
      this.score = result.score;

      if (!result.eligible) {
        this.skipped++;
        continue;
      }

      this.eligible++;
      if (result.score !== null) {
        this.total += result.score;
        this.tracked++;
      }
    }
  }

  getOverall() {
    if (this.tracked === 0 || this.tracked / this.eligible < 0.75) {
      return null;
    }
    return this.total / this.tracked;
  }

  limitNumber(value, minimum = 0, maximum = 1) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  average(values) {
    if (values.length === 0) return null;
    let total = 0;
    for (let i = 0; i < values.length; i++) total += values[i];
    return total / values.length;
  }

  dotProduct(a, b) {
    let total = 0;
    for (let i = 0; i < a.length; i++) total += a[i] * b[i];
    return total;
  }

  subtractVectors(a, b) {
    let result = [];
    for (let i = 0; i < a.length; i++) result.push(a[i] - b[i]);
    return result;
  }

  unitVector(vector) {
    let length = Math.hypot(...vector);
    if (length <= 0.00000001) return null;
    let result = [];
    for (let i = 0; i < vector.length; i++) result.push(vector[i] / length);
    return result;
  }

  countDirections(directions) {
    let count = 0;
    for (let i = 0; i < directions.length; i++) {
      if (directions[i] !== null) count++;
    }
    return count;
  }

  meanVector(vectors) {
    let result = [];
    for (let axis = 0; axis < vectors[0].length; axis++) {
      let values = [];
      for (let i = 0; i < vectors.length; i++) values.push(vectors[i][axis]);
      result.push(this.average(values));
    }
    return result;
  }

  getJoint(pose, index, space, settings) {
    if (!pose) return null;
    let points = pose.keypoints;
    if (space === "3d") points = pose.keypoints3D;

    if (!points || !points[index]) return null;

    let point = points[index];
    let confidence = point.confidence;
    if (!Number.isFinite(confidence) && pose.keypoints) {
      confidence = pose.keypoints[index]?.confidence;
    }

    if (!(confidence > settings.confidence)) return null;

    let vector = [point.x, point.y];
    if (space === "3d") vector.push(point.z);

    for (let i = 0; i < vector.length; i++) {
      if (!Number.isFinite(vector[i])) return null;
    }
    return vector;
  }

  getBodyAxes(pose, settings) {
    let leftShoulder = this.getJoint(pose, 11, "3d", settings);
    let rightShoulder = this.getJoint(pose, 12, "3d", settings);
    let leftHip = this.getJoint(pose, 23, "3d", settings);
    let rightHip = this.getJoint(pose, 24, "3d", settings);

    if (!leftShoulder || !rightShoulder || !leftHip || !rightHip) return null;

    let right = this.unitVector(
      this.subtractVectors(rightShoulder, leftShoulder)
    );
    let torso = [];
    for (let i = 0; i < 3; i++) {
      torso.push(
        (leftShoulder[i] + rightShoulder[i] - leftHip[i] - rightHip[i]) / 2
      );
    }
    torso = this.unitVector(torso);

    if (!right || !torso) return null;

    let vertical = [];
    let sidewaysPart = this.dotProduct(torso, right);
    for (let i = 0; i < 3; i++) {
      vertical.push(torso[i] - sidewaysPart * right[i]);
    }

    if (Math.hypot(...vertical) < 0.1) return null;

    let up = this.unitVector(vertical);
    let forward = [
      right[1] * up[2] - right[2] * up[1],
      right[2] * up[0] - right[0] * up[2],
      right[0] * up[1] - right[1] * up[0],
    ];

    return [right, up, forward];
  }

  smoothDirection(current, previous, weight) {
    let blended = [];
    for (let i = 0; i < current.length; i++) {
      blended.push(weight * current[i] + (1 - weight) * previous[i]);
    }
    return this.unitVector(blended);
  }

  preparePoseFrames(frames, space, mirror, settings) {
    let prepared = [];
    let segments = this.armSegments;
    if (settings.mode === "full") {
      segments = this.armSegments.concat(this.legSegments);
    }

    for (let i = 0; i < frames.length; i++) {
      let frame = frames[i];
      let previous = prepared[prepared.length - 1];

      if (
        !Number.isFinite(frame.time) ||
        (previous && frame.time <= previous.time)
      ) {
        throw Error("Frame times must be finite and strictly increasing");
      }

      let axes = null;
      let needsBodyAxes = space === "3d" && settings.mode === "full";
      if (needsBodyAxes) axes = this.getBodyAxes(frame.pose, settings);

      let directions = [];
      for (let limb = 0; limb < segments.length; limb++) {
        let start = segments[limb][0];
        let end = segments[limb][1];

        if (mirror) {
          start = start % 2 === 1 ? start + 1 : start - 1;
          end = end % 2 === 1 ? end + 1 : end - 1;
        }

        let a = this.getJoint(frame.pose, start, space, settings);
        let b = this.getJoint(frame.pose, end, space, settings);
        let direction = null;

        if (a && b && (!needsBodyAxes || axes)) {
          direction = this.unitVector(this.subtractVectors(b, a));

          if (direction && axes) {
            direction = [
              this.dotProduct(direction, axes[0]),
              this.dotProduct(direction, axes[1]),
              this.dotProduct(direction, axes[2]),
            ];
          }

          if (direction && mirror) direction[0] *= -1;
        }
        directions.push(direction);
      }

      let gap = previous ? frame.time - previous.time : Infinity;
      let weight =
        settings.smoothingSeconds > 0
          ? 1 - Math.exp(-gap / settings.smoothingSeconds)
          : 1;

      for (let limb = 0; limb < directions.length; limb++) {
        if (
          directions[limb] &&
          previous &&
          previous.dirs[limb] &&
          gap <= settings.maxGap
        ) {
          directions[limb] = this.smoothDirection(
            directions[limb],
            previous.dirs[limb],
            weight
          );
        }
      }

      prepared.push({
        time: frame.time,
        dirs: directions,
        valid:
          this.countDirections(directions) >= Math.ceil(segments.length * 0.75),
      });
    }

    return prepared;
  }

  compareDirections(reference, player, settings) {
    let invalid = { valid: false, cost: 1, angle: null, form: null };
    if (!reference || !player) return invalid;

    let angles = [];
    let scores = [];

    for (let limb = 0; limb < reference.dirs.length; limb++) {
      let a = reference.dirs[limb];
      let b = player.dirs[limb];
      if (!a || !b) continue;

      let cosine = this.limitNumber(this.dotProduct(a, b), -1, 1);
      let angle = (Math.acos(cosine) * 180) / Math.PI;
      angles.push(angle);

      let excess = Math.max(0, angle - settings.angleFree);
      scores.push(
        this.limitNumber(1 - excess / (settings.angleZero - settings.angleFree))
      );
    }

    if (angles.length < Math.ceil(reference.dirs.length * 0.75)) return invalid;

    return {
      valid: true,
      angle: this.average(angles),
      cost: this.average(angles) / 90,
      form: 100 * this.average(scores),
    };
  }

  alignSequences(reference, player, settings) {
    let rowCount = reference.length;
    let columnCount = player.length;
    if (rowCount === 0 || columnCount === 0) return { path: [], cost: null };

    let table = [];
    for (let i = 0; i < rowCount; i++)
      table.push(new Array(columnCount).fill(null));

    for (let i = 0; i < rowCount; i++) {
      for (let j = 0; j < columnCount; j++) {
        let delay = player[j].time - reference[i].time;
        if (delay < -settings.early - 1e-8 || delay > settings.late + 1e-8)
          continue;

        let cost = this.compareDirections(reference[i], player[j], settings)
          .cost;
        cost += 0.0001 * Math.abs(delay);

        let states = [];
        for (let s = 0; s < 5; s++) states.push({ cost: Infinity, prev: null });

        if (i === 0 && (!settings.anchor || j === 0)) {
          let startState = 0;
          let startCost = cost;
          if (settings.anchor) {
            startCost = 0;
            if (settings.anchorCount >= 3) startState = 4;
            else if (settings.anchorCount === 2) startState = 3;
          }
          states[startState] = { cost: startCost, prev: null };
        }

        if (i > 0 && j > 0)
          this.considerPath(
            table,
            states,
            0,
            i - 1,
            j - 1,
            [0, 1, 2, 3, 4],
            cost,
            0
          );
        if (j > 0 && !(settings.anchor && i === 0)) {
          this.considerPath(
            table,
            states,
            1,
            i,
            j - 1,
            [0, 3, 4],
            cost,
            settings.warpPenalty
          );
          this.considerPath(
            table,
            states,
            2,
            i,
            j - 1,
            [1],
            cost,
            settings.warpPenalty
          );
        }
        if (i > 0) {
          this.considerPath(
            table,
            states,
            3,
            i - 1,
            j,
            [0, 1, 2],
            cost,
            settings.warpPenalty
          );
          this.considerPath(
            table,
            states,
            4,
            i - 1,
            j,
            [3],
            cost,
            settings.warpPenalty
          );
        }

        table[i][j] = states;
      }
    }

    let best = null;
    for (let j = 0; j < columnCount; j++) {
      for (let s = 0; s < 5; s++) {
        let cell = table[rowCount - 1][j];
        if (!cell) continue;
        let candidate = cell[s];
        if (
          Number.isFinite(candidate.cost) &&
          (!best || candidate.cost < best.cost)
        ) {
          best = { cost: candidate.cost, at: [rowCount - 1, j, s] };
        }
      }
    }

    if (!best) return { path: [], cost: null };

    let path = [];
    let pos = best.at;
    while (pos) {
      let [i, j, s] = pos;
      path.push([i, j]);
      pos = table[i][j][s].prev;
    }

    return { path: path.reverse(), cost: best.cost };
  }

  considerPath(table, states, state, row, column, allowed, cost, penalty) {
    let previous = table[row][column];
    if (!previous) return;

    for (let i = 0; i < allowed.length; i++) {
      let previousState = allowed[i];
      let totalCost = previous[previousState].cost + cost + penalty;

      if (totalCost < states[state].cost) {
        states[state] = { cost: totalCost, prev: [row, column, previousState] };
      }
    }
  }

  compareMovement(index, reference, matched, settings) {
    let end = reference[index].time;
    let start = end - settings.windowSeconds;
    let indices = [];

    for (let i = index; i >= 0 && reference[i].time >= start - 1e-8; i--) {
      indices.unshift(i);
    }

    let empty = { score: null, ratio: null, correlation: null };
    if (indices.length < 4 || end - reference[indices[0]].time < 0.6 - 1e-8) {
      return Object.assign({ state: "warmup" }, empty);
    }

    let knownLimbs = 0;
    let scores = [],
      ratios = [],
      correlations = [],
      referenceAmounts = [],
      playerAmounts = [];

    for (let limb = 0; limb < reference[index].dirs.length; limb++) {
      let referenceIndices = [],
        pairedIndices = [];

      for (let i = 0; i < indices.length; i++) {
        let frame = indices[i];
        if (!reference[frame].dirs[limb]) continue;
        referenceIndices.push(frame);
        if (matched[frame] && matched[frame].dirs[limb])
          pairedIndices.push(frame);
      }

      if (referenceIndices.length < Math.ceil(indices.length * 0.75)) continue;
      if (
        pairedIndices.length < Math.ceil(referenceIndices.length * 0.75) ||
        pairedIndices.length < 4
      )
        continue;

      knownLimbs++;
      let referenceVectors = [],
        playerVectors = [];

      for (let i = 0; i < pairedIndices.length; i++) {
        let frame = pairedIndices[i];
        referenceVectors.push(reference[frame].dirs[limb]);
        playerVectors.push(matched[frame].dirs[limb]);
      }

      let referenceMean = this.meanVector(referenceVectors);
      let playerMean = this.meanVector(playerVectors);

      let referenceEnergy = 0,
        playerEnergy = 0,
        sharedChange = 0;
      for (let i = 0; i < referenceVectors.length; i++) {
        let a = this.subtractVectors(referenceVectors[i], referenceMean);
        let b = this.subtractVectors(playerVectors[i], playerMean);
        referenceEnergy += this.dotProduct(a, a);
        playerEnergy += this.dotProduct(b, b);
        sharedChange += this.dotProduct(a, b);
      }

      let referenceAmount = Math.sqrt(
        referenceEnergy / referenceVectors.length
      );
      let playerAmount = Math.sqrt(playerEnergy / playerVectors.length);

      if (referenceAmount < settings.activityNoise) continue;

      let ratio = playerAmount / referenceAmount;
      let correlation = 0;
      if (referenceEnergy * playerEnergy > 1e-12) {
        correlation = this.limitNumber(
          sharedChange / Math.sqrt(referenceEnergy * playerEnergy),
          -1,
          1
        );
      }

      let amplitudeScore = 1;
      if (ratio < settings.amplitudeLow)
        amplitudeScore = ratio / settings.amplitudeLow;
      else if (ratio > settings.amplitudeHigh)
        amplitudeScore = settings.amplitudeHigh / ratio;

      scores.push(100 * Math.max(0, correlation) * amplitudeScore);
      ratios.push(ratio);
      correlations.push(correlation);
      referenceAmounts.push(referenceAmount);
      playerAmounts.push(playerAmount);
    }

    if (knownLimbs < Math.ceil(reference[index].dirs.length * 0.75)) {
      return Object.assign({ state: "unknown" }, empty);
    }

    if (scores.length === 0) return Object.assign({ state: "hold" }, empty);

    return {
      state: "moving",
      score: this.average(scores),
      ratio: this.average(ratios),
      correlation: this.average(correlations),
      activeLimbs: scores.length,
      referenceRMS: this.average(referenceAmounts),
      playerRMS: this.average(playerAmounts),
    };
  }

  calculateTargetScore(index, playerIndices) {
    let settings = this.settings;
    let reference = this.reference[index];
    let player = this.matched[index];

    let result = {
      index: index,
      time: reference.time,
      eligible: reference.valid,
      score: null,
      form: null,
      trajectory: null,
      lag: null,
      reason: reference.valid ? "missing_player" : "missing_reference",
      playerIndices: playerIndices,
    };

    if (!reference.valid || !player) return result;

    let motion = this.compareMovement(
      index,
      this.reference,
      this.matched,
      settings
    );
    let delay = player.playerTime - reference.time;

    result.form = player.form;
    result.lag = delay;

    let absDelay = Math.abs(delay);
    let timingPenalty = 0;
    if (absDelay > settings.timingFree) {
      timingPenalty = Math.min(
        settings.timingMaxPenalty,
        (absDelay - settings.timingFree) * 5
      );
    }

    if (motion.state === "unknown") {
      let referenceMotion = this.compareMovement(
        index,
        this.reference,
        this.reference,
        settings
      );
      result.reason = "insufficient_player_motion_history";
      if (referenceMotion.state === "unknown") {
        result.reason = "reference_motion_unavailable_form_only";
        result.score = this.limitNumber(player.form - timingPenalty, 0, 100);
      }
      return result;
    }

    result.trajectory = motion.score;
    let scoreComponent = player.form;

    if (motion.state === "moving" && motion.score !== null) {
      scoreComponent =
        settings.formWeight * player.form +
        (1 - settings.formWeight) * motion.score;
    }

    result.score = this.limitNumber(scoreComponent - timingPenalty, 0, 100);
    return result;
  }

  update(history, currentTime, forceFinish = false) {
    if (this.reference.length === 0) return [];

    let settings = this.settings;
    let players = this.preparePoseFrames(
      history,
      settings.space,
      settings.mirror,
      settings
    );
    let newResults = [];

    while (this.next < this.reference.length) {
      let targetRef = this.reference[this.next];
      // Wait until the full late window exists before closing this frame.
      if (!forceFinish && targetRef.time > currentTime - settings.late) break;

      let windowStart = targetRef.time - settings.windowSeconds;
      let windowEnd = targetRef.time + settings.late;

      let refWindow = [],
        refIndices = [];
      for (let i = 0; i < this.reference.length; i++) {
        if (
          this.reference[i].time >= windowStart &&
          this.reference[i].time <= windowEnd
        ) {
          refWindow.push(this.reference[i]);
          refIndices.push(i);
        }
      }

      let playerWindow = [],
        playerIndices = [];
      for (let j = 0; j < players.length; j++) {
        if (
          players[j].time >= windowStart - settings.early &&
          players[j].time <= windowEnd + settings.late
        ) {
          playerWindow.push(players[j]);
          playerIndices.push(j);
        }
      }

      if (refWindow.length > 0 && playerWindow.length > 0) {
        let alignment = this.alignSequences(refWindow, playerWindow, settings);

        if (alignment.path.length > 0) {
          for (let k = 0; k < alignment.path.length; k++) {
            let [rIdx, pIdx] = alignment.path[k];
            let globalR = refIndices[rIdx];
            let pFrame = playerWindow[pIdx];

            if (
              globalR === this.next &&
              (!this.matched[globalR] || pFrame.valid)
            ) {
              let diff = this.compareDirections(
                this.reference[globalR],
                pFrame,
                settings
              );

              if (diff.valid) {
                this.matched[globalR] = {
                  dirs: pFrame.dirs,
                  form: diff.form,
                  playerTime: pFrame.time,
                };
              }
            }
          }
        }
      }

      let result = this.calculateTargetScore(this.next, playerIndices);
      this.results.push(result);
      newResults.push(result);
      this.next++;
    }

    return newResults;
  }
}

if (typeof module !== "undefined") module.exports = DanceScorer;
