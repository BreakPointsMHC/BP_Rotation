class Pet {
  constructor(x,y,size){
    this.sprite = new Sprite(x, y, size, size);
    this.hunger = 200;
    this.happy = 100;
    this.homeX = x;
    this.homeY = y;
 
    this.sprite.addAnis('assets/Idle.png',{
      stand: {row: 0, frames:2, frameDelay: 14 },
    });
      this.sprite.addAnis('assets/Flap.png',{
      happy: {row: 0, frames:2, frameDelay: 14 },
    });
       this.sprite.addAnis('assets/Run.png',{
      run: {row: 0, frames:4, frameDelay: 14 },
    });
 
 
    this.sprite.changeAni('stand');
  }
  
  updateHunger(){
    if (frameCount % 60 === 0 && this.hunger > 0) {
      this.hunger -= 2;
    }
  }
  
  feed(amount){
    this.hunger += amount;
    char.sprite.changeAni("happy");
    setTimeout(() => {
      this.sprite.changeAni('stand');
    }, 2000); // stop after 1s
    if(this.hunger > 100){
      this.hunger = 100;
    }
  
  }
  
  displayStats() {
    let x = this.sprite.x - 50;
    let y = this.sprite.y - 80;

    // draw the gray bar
    fill(100);
    noStroke();
    rect(x - 50, y + 100, 200, 10, 5);

    // draw the fill gauge
    if (this.hunger > 50) fill(0, 255, 0); //green
    else if (this.hunger > 20) fill(255, 255, 0); // yellow
    else fill(255, 0, 0); // red
    
    rect(x - 50, y + 100, this.hunger, 10, 5);
    
    // label
    fill(0);
    textSize(12);
    textAlign(CENTER);
    text("FULL", this.sprite.x, y + 130 - 5);
  }
  
}