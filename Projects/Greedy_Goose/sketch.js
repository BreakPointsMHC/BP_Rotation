let handpose;
let video;
let hands = [];
let char;
let bg;
let apple;
let icecream;
let snack;
let isHoldingSnack = false;
let soundfx;


function preload() { 
  handPose = ml5.handPose();
  soundfx = loadSound('assets/eatsfx.mp3');
  
  char = new Pet(windowWidth/2,windowHeight - 200,64);

  
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  
  video = createCapture(VIDEO);
  video.size(width, height);
  //video.hide();

  handPose.detectStart(video, gotHands);
  char.sprite.scale = 10;
  
  apple = new Sprite(100, 100, 100, 100);
  apple.color = 'pink'; 
  apple.text = "🍎";
  apple.textSize = 50;
  apple.collider = 'static';
  
  icecream = new Sprite(300, 100, 100, 100);
  icecream.color = 'pink'; 
  icecream.text = "🍦";
  icecream.textSize = 50;
  icecream.collider = 'static';
  
  resetSprite = new Sprite(900, 100, 300, 100); 
  resetSprite.color = 'lightblue'; 
  resetSprite.text = "🏠 - Reset"; // reset the goose to its original position/ home
  resetSprite.textSize = 50;
  resetSprite.collider = 'static'; 
}

function gotHands(results) {
  hands = results;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  //clear()
  image(video, 0, 0, width, height);
  background(192,212,112)
  char.updateHunger(); // handle hunger timing
  char.displayStats(); // draw the UI bars
  
  // instruction
  textAlign(LEFT, TOP);
  textSize(30);
  textStyle(BOLD);
  noStroke();
  fill(255, 255, 255, 180); // 180 for transparency
  rect(50, height - 70, 800, 32, 10); 
  fill(50); // dark gray text
  text("Hold your hand, hover over a snack, feed the goose!", 50, height -70);
  
  if (hands.length > 0) {
    
    // tracking hand/palm
    let totalX = 0;
    let totalY = 0;
    let handPoints = hands[0].keypoints.length; 
    for (let i = 0; i < handPoints; i++) {
      totalX += hands[0].keypoints[i].x;
      totalY += hands[0].keypoints[i].y;
    }
    let handX = totalX / handPoints;
    let handY = totalY / handPoints;

    // draw a circle indicate hand
    fill(238, 191, 25, 100); 
    circle(handX, handY, 100);
    // keep a circle indiccate pointer
    fill(238, 72, 60);
    circle(handX, handY, 20);
    
    
    // reset if hover over home
    if (dist(handX, handY, resetSprite.x, resetSprite.y) < 80) {
      // stop all movement and rotation
      char.sprite.speed = 0;
      char.sprite.rotationSpeed = 0;
      char.sprite.rotation = 0;
      
      // go back
      char.sprite.x = char.homeX;  
      char.sprite.y = char.homeY;  
        
      // reset animation
      if (char.sprite.ani.name !== 'stand') {
         char.sprite.changeAni('stand');
      }
    }

    // pick apple
    if (!isHoldingSnack && dist(handX, handY, apple.x, apple.y) < 50) {
      isHoldingSnack = true;
      snack = "🍎";
    }
    
    // pick ice cream
    if (!isHoldingSnack && dist(handX, handY, icecream.x, icecream.y) < 50) {
      isHoldingSnack = true;
      snack = "🍦";
    }
    
    // feeding
    if (isHoldingSnack) {
    
      textSize(80);
      
      if (snack === "🍦") {
        // move toward
        text("🍦", handX, handY);
        char.sprite.moveTowards(handX, handY, 0.03);
        char.sprite.changeAni('run'); 
      } else {
        // stand
        text("🍎", handX, handY);
        char.sprite.speed = 0; 
        if (char.sprite.ani.name !== 'happy') {
           char.sprite.changeAni('stand');
        }
      }
    
      // if holding snack near
      if (dist(handX, handY, char.sprite.x, char.sprite.y) < 100) {
        let snackPoint = 0;
        if (snack === "🍦") {
          snackPoint = -20; // ice cream leading to hungrier
        } else if (snack === "🍎") {
          snackPoint = 20; // apples actually fill the stomach
        }
        isHoldingSnack = false; // eaten
        char.feed(snackPoint);
        char.sprite.speed = 0;
        soundfx.play()
        
      }
    }
  }
  
  char.sprite.x = constrain(char.sprite.x, 32, width - 32);
  char.sprite.y = constrain(char.sprite.y, 32, height - 32);
}