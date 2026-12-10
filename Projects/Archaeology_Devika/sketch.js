let videoW;
let videoH;
const camIndx = 0;
const mirroring = true;
const rotation = 0; // in angles
const maxNumHands = 3;

var bpDisplays; 

//variable to keep track of the last time a hand motion was detected
let time;
//variable to keep track of the time since win
let winTime;
//variable to keep track of if the win happened
let winNow;
//text for the timer to function (keeps track of when a hand motion was first detected)
let startTime
//variable to track whether the timer is over or not
let timerOver

//global variables of the graphic objects
//text of treasures left
let left;
//text for the timer
let timer;

//this will be the object of the top layer of soil the player 'digs' through
let topLayer;
//this will be the layer with the treasures
let treasureLayer;
//this will be the screen players will see when they win
let winLayer;

//this will be a locket to find
let locket;
//a goblet
let goblet;
//a ring
let ring;
//small bones
let smallBones;
//large bones
let largeBones;

//array for treasure objects
let treasures = [];
//array to keep track of selected treasures
let coordinates = [];

//function to initialize and create graphic objects
function createObjects() {
  //code to initalize the winLayer
  winLayer = createGraphics(videoW, videoH);
  //initialize winNow so that it reads that the win never happened
  winNow = 0;
  
  //code to create the text of treasures left
  left = createGraphics(videoW, videoH/6);
  left.fill(255, 254, 252);
  left.textAlign(CENTER, CENTER);
  left.textSize(left.height/2);
  left.text("Treasures Left: 3/3", left.width/2, left.height/2);

  //code to create the text of the timer
  timer = createGraphics(videoW, videoH/6);
  timer.fill(255, 254, 252);
  timer.textAlign(CENTER, CENTER);
  timer.textSize(timer.height/2);
  timer.text("Time Remaining: 10:00", left.width/2, left.height/2);
  //set the start time:
  startTime = -1;
  
  //code to create the top layer of soil
  topLayer = createGraphics(videoW, videoH);
  topLayer.background(194, 155, 108);

  //code to create a treasure (locket)
  //set the object size to a eighth of the screen
  locket = createGraphics(videoW/8, videoH/8);
  //set the original locket to yellow
  locket.fill(255, 191, 0);
  locket.circle(locket.width/2, locket.height/2, locket.height);
  //add a silver band to the locket
  locket.fill(232, 232, 232);
  locket.circle(locket.width/2, locket.height/2, locket.height/2);
  //add a ruby in the middle
  locket.fill(255, 44, 44);
  locket.circle(locket.width/2, locket.height/2, locket.height/4);

  //code to create the goblet
  goblet = createGraphics(videoW/8, videoH/8);
  goblet.fill(255, 191, 0);
  goblet.ellipse(goblet.width/2, goblet.height*0.62, goblet.width/20, goblet.height*0.4);
  goblet.fill(255, 191, 0);
  goblet.arc(goblet.width/2, goblet.height*0.05, goblet.height*0.9, goblet.height*0.8, 0, PI);
  goblet.fill(255, 191, 0);
  goblet.arc(goblet.width/2, goblet.height*0.99, goblet.height*0.7, goblet.height*0.4, PI, 0);

  //code to create the ring
  ring = createGraphics(videoW/8, videoH/8);
  ring.noFill()
  ring.stroke(255, 191, 0);
  ring.strokeWeight(ring.height/20);
  ring.circle(ring.width/2, ring.height*0.62, ring.height*0.7);
  ring.fill(255, 44, 44);
  ring.noStroke;
  ring.circle(ring.width/2, ring.height*0.15, ring.height*0.3);

  //code to create small bones
  smallBones = createGraphics(videoW/8, videoH/8);
  //small circle for the head
  smallBones.fill(246, 244, 241);
  smallBones.circle(smallBones.width/2, smallBones.height*0.14, smallBones.height*0.28);
  //beak on the head
  smallBones.fill(22, 13, 8);
  smallBones.triangle(smallBones.width/2 - smallBones.height*0.09, smallBones.height*0.14 - smallBones.height/30, smallBones.width/2 + smallBones.height*0.09, smallBones.height*0.14 - smallBones.height/30, smallBones.width/2, smallBones.height*0.14 + smallBones.height/15);  
  //body
  smallBones.fill(246, 244, 241);
  smallBones.circle(smallBones.width/2, smallBones.height/2, smallBones.height/2);
  //wings
  smallBones.fill(246, 244, 241);
  smallBones.triangle(smallBones.width*0.4, smallBones.height*0.3, smallBones.width*0.03, smallBones.height*0.45, smallBones.width*0.38, smallBones.height*0.62);
  smallBones.fill(246, 244, 241);
  smallBones.triangle(smallBones.width*0.6, smallBones.height*0.3, smallBones.width*0.97, smallBones.height*0.45, smallBones.width*0.62, smallBones.height*0.62);
  //legs
  smallBones.fill(246, 244, 241);
  smallBones.ellipse(smallBones.width/2 - smallBones.width/12, smallBones.height*0.75, smallBones.width/24, smallBones.height*0.4); 
  smallBones.fill(246, 244, 241);
  smallBones.ellipse(smallBones.width/2 + smallBones.width/12, smallBones.height*0.75, smallBones.width/24, smallBones.height*0.4);
  //feet
  smallBones.fill(246, 244, 241);
  smallBones.ellipse(smallBones.width/2 - smallBones.width/8, smallBones.height*0.93, smallBones.width/6, smallBones.height/10);
  smallBones.fill(246, 244, 241);
  smallBones.ellipse(smallBones.width/2 + smallBones.width/8, smallBones.height*0.93, smallBones.width/6, smallBones.height/10);

  //code to create large bones
  largeBones = createGraphics(videoW/8, videoH/8);
  //coloring the lines
  largeBones.noFill()
  largeBones.stroke(246, 244, 241);
  largeBones.strokeWeight(largeBones.height/18);
  //fish ribs
  largeBones.line(largeBones.width*0.27, largeBones.height/2 - largeBones.height*0.18, largeBones.width*0.24, largeBones.height/2 + largeBones.height*0.18);
  largeBones.line(largeBones.width*0.37, largeBones.height/2 - largeBones.height*0.32, largeBones.width*0.34, largeBones.height/2 + largeBones.height*0.32);
  largeBones.line(largeBones.width*0.47, largeBones.height/2 - largeBones.height*0.42, largeBones.width*0.44, largeBones.height/2 + largeBones.height*0.42);
  largeBones.line(largeBones.width*0.57, largeBones.height/2 - largeBones.height*0.36, largeBones.width*0.54, largeBones.height/2 + largeBones.height*0.36);
  largeBones.line(largeBones.width*0.67, largeBones.height/2 - largeBones.height*0.26, largeBones.width*0.64, largeBones.height/2 + largeBones.height*0.26);
  //fish spine
  largeBones.line(largeBones.width*0.1, largeBones.height/2, largeBones.width*0.85, largeBones.height/2);
  //fish head and tail
  largeBones.fill(246, 244, 241)
  largeBones.strokeWeight(1);
  largeBones.triangle(largeBones.width*0.14, largeBones.height/2, largeBones.width*0.01, largeBones.height*0.12, largeBones.width*0.01, largeBones.height*0.88);
  largeBones.triangle(largeBones.width*0.78, largeBones.height*0.12, largeBones.width*0.78, largeBones.height*0.88, largeBones.width*0.99, largeBones.height/2);
  //eye
  largeBones.noStroke();
  largeBones.fill(22, 13, 8);
  largeBones.circle(largeBones.width*0.88, largeBones.height*0.4, largeBones.height*0.08);

  //add all treasures to the array
  treasures.push(locket);
  treasures.push(goblet);
  treasures.push(ring);
  treasures.push(smallBones);
  treasures.push(largeBones);

  //initalize the treasure layer
  treasureLayer = createGraphics(videoW, videoH);
}

//function to select 3 random treasures
//generate x and y coordinates for them so they don't overlap
//and stamp them onto the treasure layer
function setTreasures() {
  //make sure treasure layer is clear
  treasureLayer.clear();
  //make sure the keep track array is clear
  coordinates.length = 0;
  
  //array to find 3 random indexes to pull random treasures from the treasures array
  let nums = [0, 1, 2, 3, 4];
  nums = shuffle(nums);
  let three = nums.slice(0, 3);

  //generate x and y coordinates for the treasures
  //Stamp thtose treasures onto the treasure map
  while (coordinates.length < 3) {
    let x = random(videoW/16 + 100, (videoW - videoW/16) - 100);
    let y = random(left.height + 100, (videoH - timer.height) - 100);
    let tooClose = false;

  //check to make sure the treasure positions do not overlap
   for (let i = 0; i < coordinates.length; i++) {
     let distance = dist (coordinates[i].x, coordinates[i].y, x, y);
     if (distance < (videoW/8 + videoH/20)) {
       tooClose = true;
     }
   }

    //if they are not on top of each other
    //add the treasure to the treasure layer
    //push the x and y coordinates to the array to keep track for the next treasure
   if (!tooClose) {
    treasureLayer.imageMode(CENTER);
    treasureLayer.image(treasures[three[coordinates.length]], x, y);
    coordinates.push({
      i: treasures[three[coordinates.length]],
      x: x,
      y: y,
      found: false,
      });
    }
  }
}

function setup() {
  //set videoW and videoH
  videoW = windowWidth;
  videoH = windowHeight;
  // instantiate a BPDisplays object to handle video processing
  // bpDisplays = new BPDisplays( initVideoInteraction, videoW, videoH, camIndx, mirroring ); 
  bpDisplays = new BPDisplaysHands(initVideoInteraction, videoW, videoH, camIndx, mirroring, rotation, maxNumHands);
  
  createCanvas(videoW, videoH);

  //brown dirt background
  background(116, 79, 62);

  //create and set graphic objects
  createObjects();
  setTreasures();

  //display graphic objects
  //treasures
  image(treasureLayer, 0, 0);
  //top soil layer
  image(topLayer, 0, 0);
  //text
  image(left, ((videoW - left.width) / 2), 0);
  //timer
  image(timer, ((videoW - timer.width) / 2), (videoH - timer.height));
}

function draw() {
  // if the video stream isn't set up yet, don't do anything
  if (!bpDisplays.isCaptureReady() ) return;

  //brown dirt background
  background(116, 79, 62);
  //treasures
  image(treasureLayer, 0, 0);
  //top soil layer
  image(topLayer, 0, 0);
  //text
  image(left, ((videoW - left.width) / 2), 0);
  //timer
  image(timer, ((videoW - timer.width) / 2), (videoH - timer.height));
  
  //function to dig holes based on hand position
  dig();

  //function to detect where the hole is and if the treasure has been uncovered
  detect();

  //function to detect the timer and change it
  timerChange();

  //function to check whether to reset and if so, do it
  reset();
}

//move your hand over the canvas to dig a hole
function dig() {
  // Don't do anything if the results are empty (nothing detected)
  if (!bpDisplays.handResults) return;

  // If there are results in the landmarks then let's go through them
  if (bpDisplays.handResults.multiHandLandmarks) {
    for (const landmarks of bpDisplays.handResults.multiHandLandmarks) {
      //update the last time hand motion was detected to the current
      time = millis();
      
      //take coordinates of the tip of the middle finger
      let fingerX = landmarks[12].x * videoW;
      let fingerY = landmarks[12].y * videoH;

      //for where the landmark is, erase a circle in the top layer
      //turn on erase mode
      topLayer.erase();
      //set the eraser mark as a circle at the landmark's x and y places
      topLayer.ellipse(fingerX, fingerY, 60);
      //end erase mode
      topLayer.noErase();
    }
  }
}

//detect whether a treasure has been found
//compare where the transparent pizels "dug" area are to where the treasures are
function detect() {
  //if all the treasures are found, call a win
  //and leave
  if (checkAllClear() == true) {
    win();
    return;
  }
  
  //store the pixels in the top layer
  topLayer.loadPixels();
  //get the pixel buffer scale rate
  let pxD = topLayer.pixelDensity()

  //variables for keeping track of treasures found
  let num = 0
  
  //iterate through the chosen treasures
  for (let i = 0; i < coordinates.length; i++) {
    //variables for keeping track of pixels
    let count = 0;
    let cleared = 0;
    
    //the current treasure
    let treasure = coordinates[i];

    //if the treasure has already been found, move on to the next
    if (treasure.found == true) {
      num = num + 1;
      continue;
    }
    
    //corners of the graphic object (always a rectangle)
    //I made them all the same size so this should always work
    //I only need the top left and top right coordinates
    let topLeftX = floor(treasure.x - videoW/16);
    let topLeftY = floor(treasure.y - videoH/16);
    let bottomRightX = floor(treasure.x + videoW/16);
    let bottomRightY = floor(treasure.y + videoH/16);

    //iterate through the rows
    //skip by 5 because that seems like a lot of pixels to get through
    //also the holes that each finger digs through are fairly large
    for (let row = topLeftY; row < bottomRightY; row = row + 5) {
      //from each row, iterate through the pixels
      for (let square = topLeftX; square < bottomRightX; square = square + 5) {
        //convert the specific x and y coordinates into pixels
        //the formula for a pixel location based on x and y coordinates is:
        //pixel = 4 (because every pixel has 4 places) * (y*width (to skip rows) + x (where in the current row))
        //and +3 at the end because we want the alpha (4th) value of the pixel
        //multiply all dimensions by the buffer to keep track of where the physical pixels are
        let px = 4 * ((row * pxD) * (topLayer.width * pxD) + (square * pxD)) + 3;

        //update the variables to keep track of how many pixels there are
        //and keep track of how many are transparent
        count = count + 1;
        if (topLayer.pixels[px] < 64) {
          cleared = cleared + 1;
        }
      }
    }
    //see what percentage of the layer has been cleared
    let clearedAmount = cleared/count;
    //if the amount cleared is equal or more than 80%, count it as the object being found
    if (clearedAmount >= 0.7) {
      num = num + 1;
      treasure.found = true;
      left.clear();
      left.textAlign(CENTER, CENTER);
      left.text("Treasures Left: " + (3 - num) + "/3", left.width/2, left.height/2);
    } 
  }
}

//function to check if all of the treasures have been found
//return true if so
//and false otherwise
function checkAllClear() {
  let cleared = 0;
  for (let i = 0; i < coordinates.length; i++) {
    if (coordinates[i].found == true) {
      cleared = cleared + 1;
    }
  }
  if (cleared == 3) {
    return true;
  } else {
    return false;
  }
}

//function that draws and places the win screen
function win() {
  //set startTime to -1 to stop the timer from running in the background
  startTime = -1;
  
  //sets the winTime to the current time
  //it should only run once so that's why it's inside an if statement
  if (winNow == 0) {
    winTime = millis();
  }
  //update winNow
  winNow = 1;

    //fade in over a second
  let transparent = map((millis() - winTime), 0, 500, 0, 255, true);
  tint(255, transparent);
  
  //draws the win screen (dark background with the white words of YOU WIN)
  winLayer.background(81, 55, 43);
  winLayer.fill(255, 254, 252);
  winLayer.textAlign(CENTER, CENTER);
  winLayer.textSize(winLayer.width/10, winLayer.height/2);
  winLayer.text("YOU WIN!", winLayer.width/2, winLayer.height/2);

  //places the winLayer
  image(winLayer, 0, 0);
}

//function to do the timer
function timerChange() {
  timerOver = -1;
  
  // If there are results in the landmarks then let's go through them
  if (bpDisplays.handResults.multiHandLandmarks?.length > 0) {
    if (startTime == -1) {
      startTime = millis();
    }
  }
  
  if (startTime >= 0) {
    //this variable tracks the seconds since starting in whole numbers
    let startSeconds = floor((millis() - startTime) / 1000);
    //this variable tracks how much time is remaining
    //max with 0 to make sure it never goes negative
    let remaining = max(0, 600 - startSeconds);

    //put the time remaining into a time format
    let timerMinute = floor(remaining/60);
    let timerSecond = remaining % 60;
    let timeRemaning = nf(timerMinute, 2) + ":" + nf(timerSecond, 2);

    //redraw the timer with the updated time
    timer.clear();
    timer.textAlign(CENTER, CENTER);
    timer.text("Time Remaining: " + timeRemaning, left.width/2, left.height/2);

    if (remaining == 0) {
      timerOver = 0;
    }
  }
}

//reset the game to default
function reset() {
  //check if 11 minutes have passed without any movement
  let elapsed = millis() - time;
  //or if 10 seconds have passed since a win
  let winElapsed = millis() - winTime;
  //or if the timer has finished
  if (elapsed > 660000 || winElapsed > 10000 || timerOver == 0) {
    //if so, reset the treasures
    setTreasures();
    //reset the top layer
    topLayer.background(194, 155, 108);
    //clear the winLayer
    winLayer.clear();
    //remove all tints just in case
    noTint();
    //reset the winNow
    winNow = 0;
    //reset the left object
    left.clear()
    left.fill(255, 254, 252);
    left.textAlign(CENTER, CENTER);
    left.textSize(left.height/2);
    left.text("Treasures Left: 3/3", left.width/2, left.height/2);
    //reset the variables so this doesn't keep running
    time = millis()
    winTime = millis();

    //reset the timer
    timer.text("Time Remaining: 10:00", left.width/2, left.height/2);
    startTime = -1;
    timerOver = -1;
  }
}


function initVideoInteraction()
{  
  // put your main setup code here
  // use this to hide the capture later on (change to 0 to hide)...
  //bpDisplays.capture.style('opacity', 0.5)
  bpDisplays.capture.hide();
  
  // bpDisplays.capture.position(0,videoH) //move the capture down
  
  // give the capture a custom ID (it defaults to "webcam")
  // bpDisplays.capture.id("myVideo"); 
}