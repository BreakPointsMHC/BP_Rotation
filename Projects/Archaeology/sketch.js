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

//global variables of the graphic objects
//text of treasures left
let left;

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
  left.textSize(left.width/10, left.height/2);
  left.text("Treasures Left: 3/3", left.width/2, left.height/2);
  
  //code to create the top layer of soil
  topLayer = createGraphics(videoW, videoH);
  topLayer.background(194, 155, 108);

  //code to create a treasure (locket)
  //set the object size to a eighth of the screen
  locket = createGraphics(videoW/4, videoH/4);
  //set the original locket to yellow
  locket.fill(255, 191, 0);
  locket.circle(locket.width/2, locket.height/2, videoW/12);
  //add a silver band to the locket
  locket.fill(232, 232, 232);
  locket.circle(locket.width/2, locket.height/2, videoW/24);
  //add a ruby in the middle
  locket.fill(255, 44, 44);
  locket.ellipse(locket.width/2, locket.height/2, videoW/48, videoH/48, 6);

  //code to create the goblet
  goblet = createGraphics(videoW/4, videoH/4);
  goblet.fill(255, 191, 0);
  goblet.ellipse(goblet.width/2, goblet.height/2, 10, 40);
  goblet.fill(255, 191, 0);
  goblet.arc(goblet.width/2, goblet.height/2 - 20, 60, 40, 0, PI);
  goblet.fill(255, 191, 0);
  goblet.arc(goblet.width/2, goblet.height/2 + 20, 40, 20, PI, 0);

  //code to create the ring
  ring = createGraphics(videoW/4, videoH/4);
  ring.noFill()
  ring.stroke(255, 191, 0);
  ring.strokeWeight(6);
  ring.circle(ring.width/2, ring.height/2, videoW/16);
  ring.fill(255, 44, 44);
  ring.strokeWeight(0);
  ring.circle(ring.width/2, ring.height/2 - ring.height/3, videoW/40);

  //code to create small bones
  smallBones = createGraphics(videoW/4, videoH/4);
  //small circle for the head
  smallBones.fill(246, 244, 241);
  smallBones.circle(smallBones.width/2, smallBones.height/6, videoW/30);
  //triangle on the head
  smallBones.fill(22, 13, 8);
  smallBones.triangle(smallBones.width/2 - smallBones.width/20, smallBones.height/6 - smallBones.height/30, smallBones.width/2 + smallBones.width/20, smallBones.height/6 - smallBones.height/30, smallBones.width/2, smallBones.height/6 + smallBones.height/15);
  //body
  smallBones.fill(246, 244, 241);
  smallBones.circle(smallBones.width/2, smallBones.height/2, videoW/20);
  //wings
  smallBones.fill(246, 244, 241);
  smallBones.triangle(smallBones.width/2.5, smallBones.height/3, smallBones.width/6, smallBones.height/2.35, smallBones.width/2.7, smallBones.height/1.7, videoW/20);
  smallBones.fill(246, 244, 241);
  smallBones.triangle(smallBones.width - smallBones.width/2.7, smallBones.height - smallBones.height/2.5, smallBones.width - smallBones.width/7, smallBones.height - smallBones.height/2, smallBones.width - smallBones.width/2.5, smallBones.height - smallBones.height/1.5, videoW/20);
  //legs
  smallBones.fill(246, 244, 241);
  smallBones.ellipse(smallBones.width/2 - smallBones.width/11, smallBones.height/2 + smallBones.height/4.5, videoW/48, videoH/15);
  smallBones.fill(246, 244, 241);
  smallBones.ellipse(smallBones.width/2 + smallBones.width/11, smallBones.height/2 + smallBones.height/4.5, videoW/48, videoH/15);
  //feet
  smallBones.fill(246, 244, 241);
  smallBones.ellipse(smallBones.width/2.8, smallBones.height - smallBones.height/8, videoW/24, videoH/24);
  smallBones.fill(246, 244, 241);
  smallBones.ellipse(smallBones.width - smallBones.width/2.8, smallBones.height - smallBones.height/8, videoW/24, videoH/24);

  //code to create large bones
  largeBones = createGraphics(videoW/4, videoH/4);
  //coloring the lines
  largeBones.noFill()
  largeBones.stroke(246, 244, 241);
  largeBones.strokeWeight(10);
  //fish ribs
  largeBones.line(largeBones.width/1.37, largeBones.height/4, largeBones.width/1.2, largeBones.height/1.5);
  largeBones.line(largeBones.width/1.8, largeBones.height/6, largeBones.width/1.4, largeBones.height/1.2);
  largeBones.line(largeBones.width/2.5, largeBones.height/8, largeBones.width/1.7, largeBones.height/1.05);
  largeBones.line(largeBones.width/3.8, largeBones.height/4, largeBones.width/2.35, largeBones.height/1.1);
  largeBones.line(largeBones.width/5.5, largeBones.height/2, largeBones.width/3.5, largeBones.height/1.1);
  //fish spine
  largeBones.line(largeBones.width/6, largeBones.height/1.3, largeBones.width/1.1, largeBones.height/2.5);
  //fish head
  largeBones.fill(246, 244, 241)
  largeBones.strokeWeight(1);
  largeBones.triangle(largeBones.width/1.2, largeBones.height/5, largeBones.width * 1.001, largeBones.height/3.3, largeBones.width/1.07, largeBones.height/1.7);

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
    let x = random(100, videoW - 100);
    let y = random(left.height + 50, videoH - 100);
    let tooClose = false;

  //check to make sure the treasure positions do not overlap
   for (let i = 0; i < coordinates.length; i++) {
     let distance = dist (coordinates[i].x, coordinates[i].y, x, y);
     if (distance < videoW/4) {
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

  //function to dig holes based on hand position
  dig();

  //function to detect where the hole is and if the treasure has been uncovered
  detect();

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

//reset the game to default
function reset() {
  //check if 10 seconds have passed without any movement
  let elapsed = millis() - time;
  //or if 10 seconds have passed since a win
  let winElapsed = millis() - winTime;
  if (elapsed > 10000 || winElapsed > 10000) {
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
    left.textSize(left.width/10, left.height/2);
    left.text("Treasures Left: 3/3", left.width/2, left.height/2);
    //reset the variables so this doesn't keep running
    time = millis()
    winTime = millis();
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