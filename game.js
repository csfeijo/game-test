// River Raid Clone - JavaScript Game
// Otimizado para performance com requestAnimationFrame

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Game State
const gameState = {
    running: false,
    score: 0,
    distance: 0,
    fuel: 100,
    gameSpeed: 2,
    level: 1,
    bossActive: false,
    lastBossScore: 0
};

// Player
const playerColors = ['#00d2d3', '#ff6b6b', '#ffa502', '#2ed573', '#a29bfe', '#fd79a8', '#fdcb6e', '#6c5ce7'];
const player = {
    x: canvas.width / 2,
    y: canvas.height - 100,
    width: 30,
    height: 40,
    speed: 3.5,
    color: playerColors[0],
    colorIndex: 0,
    model: 0,
    bulletPower: 1,
    bulletWidth: 4
};
let lastScoreMilestone = 0;
let screenFlash = 0;
let transformationParticles = [];

// Input
const keys = {};
let lastShotTime = 0;
const shotCooldown = 200; // ms

// Game Objects
let bullets = [];
let enemies = [];
let fuelPickups = [];
let skullPowerups = [];
let riverBanks = [];
let explosions = [];
let particles = [];
let enemiesKilled = 0;
let nextSkullAt = 5;
let boss = null;
let bossMissiles = [];

// River generation
let riverWidth = 200;
let riverX = canvas.width / 2 - riverWidth / 2;
let riverOffset = 0;
let riverVariation = 0;

// Initialization
function init() {
    // Generate initial river banks
    for (let i = 0; i < 20; i++) {
        generateRiverSegment(i * 30);
    }
    
    // Spawn initial enemies
    for (let i = 0; i < 2; i++) {
        spawnEnemy(Math.random() * canvas.height * 0.5);
    }
    
    // Spawn initial fuel
    spawnFuelPickup(100);
}

function generateRiverSegment(y) {
    // Smooth river curves
    riverVariation += (Math.random() - 0.5) * 4;
    riverVariation = Math.max(-50, Math.min(50, riverVariation));
    
    let targetX = canvas.width / 2 - riverWidth / 2 + riverVariation;
    riverX += (targetX - riverX) * 0.1;
    
    // Vary river width
    const targetWidth = 180 + Math.sin(y * 0.01) * 40;
    riverWidth += (targetWidth - riverWidth) * 0.05;
    
    riverBanks.push({
        y: y,
        leftX: riverX,
        rightX: riverX + riverWidth
    });
}

function spawnEnemy(y) {
    const types = ['boat', 'helicopter', 'jet'];
    const type = types[Math.floor(Math.random() * types.length)];
    
    // Get river bounds at this Y position
    const nearestBank = riverBanks.find(bank => bank.y <= y) || riverBanks[0];
    const leftBound = nearestBank.leftX + 20;
    const rightBound = nearestBank.rightX - 20;
    
    const enemy = {
        x: leftBound + Math.random() * (rightBound - leftBound - 40),
        y: y,
        width: type === 'helicopter' ? 35 : 30,
        height: type === 'helicopter' ? 25 : 30,
        type: type,
        speed: type === 'jet' ? 3 : (type === 'helicopter' ? 1.5 : 1),
        health: type === 'jet' ? 2 : 1,
        color: type === 'boat' ? '#ff6b6b' : (type === 'helicopter' ? '#ff4757' : '#ee5a6f'),
        movePattern: Math.random() > 0.5 ? 1 : -1,
        moveCounter: 0
    };
    
    enemies.push(enemy);
}

function spawnFuelPickup(y) {
    const nearestBank = riverBanks.find(bank => bank.y <= y) || riverBanks[0];
    const leftBound = nearestBank.leftX + 30;
    const rightBound = nearestBank.rightX - 30;
    
    fuelPickups.push({
        x: leftBound + Math.random() * (rightBound - leftBound - 30),
        y: y,
        width: 25,
        height: 25,
        collected: false
    });
}

function spawnSkullPowerup(y) {
    const nearestBank = riverBanks.find(bank => bank.y <= y) || riverBanks[0];
    const leftBound = nearestBank.leftX + 30;
    const rightBound = nearestBank.rightX - 30;
    
    skullPowerups.push({
        x: leftBound + Math.random() * (rightBound - leftBound - 30),
        y: y,
        width: 30,
        height: 30,
        collected: false,
        pulseTimer: 0
    });
}

function spawnBoss() {
    const nearestBank = riverBanks.find(bank => bank.y <= 100) || riverBanks[0];
    const centerX = (nearestBank.leftX + nearestBank.rightX) / 2;
    
    boss = {
        x: centerX - 40,
        y: 30,
        width: 80,
        height: 60,
        health: 20,
        maxHealth: 20,
        direction: 1,
        speed: 1.5,
        shootTimer: 0,
        shootInterval: 120,
        leftBound: nearestBank.leftX + 10,
        rightBound: nearestBank.rightX - 90
    };
    
    gameState.bossActive = true;
}

function shoot() {
    const now = Date.now();
    if (now - lastShotTime > shotCooldown) {
        bullets.push({
            x: player.x + player.width / 2 - player.bulletWidth / 2,
            y: player.y - 10,
            width: player.bulletWidth,
            height: 15 + player.bulletPower * 2,
            speed: 10,
            power: player.bulletPower
        });
        lastShotTime = now;
    }
}

function createExplosion(x, y, size = 'normal') {
    const particleCount = size === 'large' ? 20 : 12;
    
    explosions.push({
        x: x,
        y: y,
        radius: 5,
        maxRadius: size === 'large' ? 40 : 25,
        alpha: 1,
        growing: true
    });
    
    for (let i = 0; i < particleCount; i++) {
        const angle = (Math.PI * 2 * i) / particleCount;
        const speed = 2 + Math.random() * 3;
        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 2 + Math.random() * 3,
            color: ['#ff4757', '#ffa502', '#ff6348'][Math.floor(Math.random() * 3)],
            life: 1
        });
    }
}

function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

function update(deltaTime) {
    if (!gameState.running) return;
    
    // Check if boss should spawn every 4000 points
    if (gameState.score >= gameState.lastBossScore + 4000 && !gameState.bossActive && !boss) {
        spawnBoss();
        gameState.lastBossScore = Math.floor(gameState.score / 4000) * 4000;
    }
    
    // Update distance only when boss is not active
    if (!gameState.bossActive) {
        gameState.distance += gameState.gameSpeed * 0.1;
    }
    
    // Check for score milestones (1000 points)
    const currentMilestone = Math.floor(gameState.score / 1000);
    if (currentMilestone > lastScoreMilestone) {
        lastScoreMilestone = currentMilestone;
        
        // Increase game speed by 10%
        gameState.gameSpeed *= 1.1;
        
        // Change player color
        player.colorIndex = (player.colorIndex + 1) % playerColors.length;
        player.color = playerColors[player.colorIndex];
        
        // Upgrade model (cycles through 8 different models)
        player.model = (player.model + 1) % 8;
        
        // Upgrade bullet power and width
        player.bulletPower++;
        player.bulletWidth = Math.min(12, 4 + player.bulletPower * 1.5);
        
        screenFlash = 1;
        
        // Create transformation particles
        for (let i = 0; i < 40; i++) {
            const angle = (Math.PI * 2 * i) / 40;
            const speed = 3 + Math.random() * 3;
            transformationParticles.push({
                x: player.x + player.width / 2,
                y: player.y + player.height / 2,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                radius: 3 + Math.random() * 4,
                color: player.color,
                life: 1
            });
        }
    }
    
    // Decrease fuel
    gameState.fuel -= 0.02;
    if (gameState.fuel <= 0) {
        endGame();
        return;
    }
    
    // Update fuel bar
    document.getElementById('fuelBarFill').style.width = gameState.fuel + '%';
    
    // Increase difficulty
    if (gameState.distance > 0 && gameState.distance % 500 < 0.2) {
        gameState.gameSpeed = Math.min(5, gameState.gameSpeed + 0.1);
        gameState.level = Math.floor(gameState.distance / 500) + 1;
    }
    
    // Player movement
    if (keys['ArrowLeft']) {
        player.x = Math.max(0, player.x - player.speed);
    }
    if (keys['ArrowRight']) {
        player.x = Math.min(canvas.width - player.width, player.x + player.speed);
    }
    if (keys['ArrowUp']) {
        player.y = Math.max(0, player.y - player.speed);
    }
    if (keys['ArrowDown']) {
        player.y = Math.min(canvas.height - player.height, player.y + player.speed);
    }
    if (keys[' ']) {
        shoot();
    }
    
    // Check if player is on the river
    const playerCenterX = player.x + player.width / 2;
    const nearestBank = riverBanks.find(bank => 
        bank.y <= player.y + player.height && bank.y + 30 >= player.y
    );
    
    if (nearestBank) {
        if (playerCenterX < nearestBank.leftX || playerCenterX > nearestBank.rightX) {
            createExplosion(player.x + player.width / 2, player.y + player.height / 2, 'large');
            endGame();
            return;
        }
    }
    
    // Update bullets
    bullets = bullets.filter(bullet => {
        bullet.y -= bullet.speed;
        return bullet.y > -bullet.height;
    });
    
    // Update enemies
    enemies.forEach(enemy => {
        // Only move enemies when boss is not active
        if (!gameState.bossActive) {
            enemy.y += gameState.gameSpeed;
        }
        
        // Enemy movement pattern
        enemy.moveCounter += 0.05;
        if (enemy.type === 'helicopter' || enemy.type === 'jet') {
            enemy.x += Math.sin(enemy.moveCounter) * enemy.movePattern * 2;
        } else if (enemy.type === 'boat') {
            enemy.x += enemy.movePattern * 0.5;
        }
        
        // Keep enemies in river bounds
        const nearBank = riverBanks.find(bank => Math.abs(bank.y - enemy.y) < 30);
        if (nearBank) {
            if (enemy.x < nearBank.leftX + 10) {
                enemy.x = nearBank.leftX + 10;
                enemy.movePattern *= -1;
            }
            if (enemy.x + enemy.width > nearBank.rightX - 10) {
                enemy.x = nearBank.rightX - enemy.width - 10;
                enemy.movePattern *= -1;
            }
        }
    });
    
    // Remove off-screen enemies
    enemies = enemies.filter(enemy => enemy.y < canvas.height + 50);
    
    // Update fuel pickups
    fuelPickups.forEach(fuel => {
        if (!gameState.bossActive) {
            fuel.y += gameState.gameSpeed;
        }
    });
    fuelPickups = fuelPickups.filter(fuel => fuel.y < canvas.height + 50 && !fuel.collected);
    
    // Update skull powerups
    skullPowerups.forEach(skull => {
        if (!gameState.bossActive) {
            skull.y += gameState.gameSpeed;
        }
        skull.pulseTimer += 0.1;
    });
    skullPowerups = skullPowerups.filter(skull => skull.y < canvas.height + 50 && !skull.collected);
    
    // Update boss
    if (boss) {
        // Move horizontally
        boss.x += boss.direction * boss.speed;
        
        // Bounce off river bounds
        if (boss.x <= boss.leftBound) {
            boss.x = boss.leftBound;
            boss.direction = 1;
        }
        if (boss.x >= boss.rightBound) {
            boss.x = boss.rightBound;
            boss.direction = -1;
        }
        
        // Shoot missiles
        boss.shootTimer++;
        if (boss.shootTimer >= boss.shootInterval) {
            boss.shootTimer = 0;
            // Shoot from left and right cannons
            bossMissiles.push({
                x: boss.x + 15,
                y: boss.y + boss.height,
                width: 6,
                height: 12,
                speed: 3,
                angle: 0
            });
            bossMissiles.push({
                x: boss.x + boss.width - 21,
                y: boss.y + boss.height,
                width: 6,
                height: 12,
                speed: 3,
                angle: 0
            });
        }
    }
    
    // Update boss missiles
    bossMissiles.forEach(missile => {
        missile.y += missile.speed;
    });
    bossMissiles = bossMissiles.filter(missile => missile.y < canvas.height);
    
    // Update river banks
    if (!gameState.bossActive) {
        riverOffset += gameState.gameSpeed;
        riverBanks.forEach(bank => {
            bank.y += gameState.gameSpeed;
        });
    }
    
    // Remove old banks and generate new ones
    riverBanks = riverBanks.filter(bank => bank.y < canvas.height + 100);
    while (riverBanks.length < 25) {
        const lastBank = riverBanks[riverBanks.length - 1];
        generateRiverSegment(lastBank.y - 30);
    }
    
    // Spawn new enemies
    if (Math.random() < 0.01 + gameState.level * 0.003) {
        spawnEnemy(-50);
    }
    
    // Spawn new fuel
    if (Math.random() < 0.01) {
        spawnFuelPickup(-50);
    }
    
    // Bullet-Enemy collision
    bullets.forEach((bullet, bulletIndex) => {
        let bulletHit = false;
        
        // Check collision with boss
        if (boss && checkCollision(bullet, boss)) {
            boss.health -= bullet.power;
            createExplosion(bullet.x, bullet.y);
            bulletHit = true;
            
            if (boss.health <= 0) {
                // Boss defeated
                createExplosion(boss.x + boss.width / 2, boss.y + boss.height / 2, 'large');
                
                // Massive particle explosion
                for (let i = 0; i < 80; i++) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = 2 + Math.random() * 6;
                    particles.push({
                        x: boss.x + boss.width / 2,
                        y: boss.y + boss.height / 2,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        radius: 3 + Math.random() * 5,
                        color: ['#ff4757', '#ffa502', '#00d2d3'][Math.floor(Math.random() * 3)],
                        life: 1
                    });
                }
                
                gameState.score += 1000;
                document.getElementById('score').textContent = gameState.score;
                screenFlash = 2;
                boss = null;
                bossMissiles = [];
                gameState.bossActive = false;
            }
        }
        
        enemies.forEach((enemy, enemyIndex) => {
            if (checkCollision(bullet, enemy)) {
                enemy.health -= bullet.power;
                
                if (enemy.health <= 0) {
                    createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
                    enemies.splice(enemyIndex, 1);
                    gameState.score += enemy.type === 'jet' ? 150 : (enemy.type === 'helicopter' ? 100 : 50);
                    document.getElementById('score').textContent = gameState.score;
                    
                    // Track kills for skull powerup
                    enemiesKilled++;
                    if (enemiesKilled >= nextSkullAt) {
                        spawnSkullPowerup(player.y - 100);
                        nextSkullAt += 5;
                    }
                }
                
                // Only destroy bullet if power is low
                if (bullet.power < 3) {
                    bulletHit = true;
                }
            }
        });
        if (bulletHit) {
            bullets.splice(bulletIndex, 1);
        }
    });
    
    // Player-Enemy collision
    enemies.forEach(enemy => {
        if (checkCollision(player, enemy)) {
            createExplosion(player.x + player.width / 2, player.y + player.height / 2, 'large');
            endGame();
        }
    });
    
    // Player-Boss Missile collision
    bossMissiles.forEach(missile => {
        if (checkCollision(player, missile)) {
            createExplosion(player.x + player.width / 2, player.y + player.height / 2, 'large');
            endGame();
        }
    });
    
    // Player-Fuel collision
    fuelPickups.forEach((fuel, index) => {
        if (checkCollision(player, fuel) && !fuel.collected) {
            fuel.collected = true;
            fuelPickups.splice(index, 1);
            gameState.fuel = Math.min(100, gameState.fuel + 30);
            gameState.score += 20;
            document.getElementById('score').textContent = gameState.score;
        }
    });
    
    // Player-Skull collision
    skullPowerups.forEach((skull, index) => {
        if (checkCollision(player, skull) && !skull.collected) {
            skull.collected = true;
            skullPowerups.splice(index, 1);
            
            // Explode all enemies on screen
            enemies.forEach(enemy => {
                createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 'large');
                gameState.score += enemy.type === 'jet' ? 150 : (enemy.type === 'helicopter' ? 100 : 50);
            });
            enemies = [];
            
            // Screen flash effect
            screenFlash = 1.5;
            
            // Create massive particle burst
            for (let i = 0; i < 60; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 2 + Math.random() * 5;
                particles.push({
                    x: player.x + player.width / 2,
                    y: player.y + player.height / 2,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    radius: 2 + Math.random() * 4,
                    color: ['#ff4757', '#ff6348', '#ffa502'][Math.floor(Math.random() * 3)],
                    life: 1
                });
            }
            
            document.getElementById('score').textContent = gameState.score;
        }
    });
    
    // Update explosions
    explosions.forEach(exp => {
        if (exp.growing) {
            exp.radius += 2;
            if (exp.radius >= exp.maxRadius) {
                exp.growing = false;
            }
        } else {
            exp.alpha -= 0.05;
        }
    });
    explosions = explosions.filter(exp => exp.alpha > 0);
    
    // Update particles
    particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.2; // gravity
        p.life -= 0.02;
    });
    particles = particles.filter(p => p.life > 0);
    
    // Update transformation particles
    transformationParticles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.015;
    });
    transformationParticles = transformationParticles.filter(p => p.life > 0);
    
    // Decrease screen flash
    if (screenFlash > 0) {
        screenFlash -= 0.05;
    }
    
    // Update UI
    document.getElementById('distance').textContent = Math.floor(gameState.distance);
}

function draw() {
    // Clear canvas
    ctx.fillStyle = '#0a2463';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw river
    ctx.fillStyle = '#1e5f8c';
    riverBanks.forEach((bank, index) => {
        if (index < riverBanks.length - 1) {
            const nextBank = riverBanks[index + 1];
            ctx.beginPath();
            ctx.moveTo(bank.leftX, bank.y);
            ctx.lineTo(nextBank.leftX, nextBank.y);
            ctx.lineTo(nextBank.rightX, nextBank.y);
            ctx.lineTo(bank.rightX, bank.y);
            ctx.closePath();
            ctx.fill();
        }
    });
    
    // Draw river banks (ground)
    ctx.fillStyle = '#2d5016';
    riverBanks.forEach((bank, index) => {
        if (index < riverBanks.length - 1) {
            const nextBank = riverBanks[index + 1];
            
            // Left bank
            ctx.fillRect(0, bank.y, bank.leftX, nextBank.y - bank.y + 5);
            
            // Right bank
            ctx.fillRect(bank.rightX, bank.y, canvas.width - bank.rightX, nextBank.y - bank.y + 5);
        }
    });
    
    // Draw river details (waves)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
        const y = (riverOffset * 2 + i * 60) % canvas.height;
        ctx.beginPath();
        for (let x = 0; x < canvas.width; x += 10) {
            const wave = Math.sin(x * 0.1 + riverOffset * 0.1) * 3;
            ctx.lineTo(x, y + wave);
        }
        ctx.stroke();
    }
    
    // Draw fuel pickups
    fuelPickups.forEach(fuel => {
        ctx.fillStyle = '#ffa502';
        ctx.fillRect(fuel.x, fuel.y, fuel.width, fuel.height);
        ctx.fillStyle = '#ff6348';
        ctx.fillRect(fuel.x + 5, fuel.y + 5, fuel.width - 10, fuel.height - 10);
        ctx.fillStyle = '#ffa502';
        ctx.fillRect(fuel.x + 8, fuel.y + 8, fuel.width - 16, fuel.height - 16);
    });
    
    // Draw skull powerups
    skullPowerups.forEach(skull => {
        const pulse = Math.sin(skull.pulseTimer) * 0.3 + 1;
        const size = skull.width * pulse;
        const offset = (skull.width - size) / 2;
        
        ctx.save();
        ctx.translate(skull.x + skull.width / 2, skull.y + skull.height / 2);
        ctx.scale(pulse, pulse);
        
        // Shadow glow
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#ff4757';
        
        // Skull head
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -3, 12, 0, Math.PI * 2);
        ctx.fill();
        
        // Eye sockets
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(-4, -5, 3, 0, Math.PI * 2);
        ctx.arc(4, -5, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // Nose
        ctx.beginPath();
        ctx.moveTo(0, -1);
        ctx.lineTo(-2, 2);
        ctx.lineTo(2, 2);
        ctx.closePath();
        ctx.fill();
        
        // Jaw
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-8, 4, 16, 6);
        
        // Teeth
        ctx.fillStyle = '#000000';
        for (let i = 0; i < 5; i++) {
            ctx.fillRect(-7 + i * 3.5, 4, 2, 6);
        }
        
        // Red glow outline
        ctx.strokeStyle = '#ff4757';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -3, 12, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.shadowBlur = 0;
        ctx.restore();
    });
    
    // Draw enemies
    enemies.forEach(enemy => {
        ctx.fillStyle = enemy.color;
        
        if (enemy.type === 'boat') {
            // Boat
            ctx.beginPath();
            ctx.moveTo(enemy.x + enemy.width / 2, enemy.y);
            ctx.lineTo(enemy.x + enemy.width, enemy.y + enemy.height);
            ctx.lineTo(enemy.x, enemy.y + enemy.height);
            ctx.closePath();
            ctx.fill();
        } else if (enemy.type === 'helicopter') {
            // Helicopter body
            ctx.fillRect(enemy.x + 5, enemy.y + 10, enemy.width - 10, enemy.height - 15);
            // Rotor
            ctx.fillRect(enemy.x, enemy.y + 5, enemy.width, 3);
            // Tail
            ctx.fillRect(enemy.x + enemy.width - 10, enemy.y + 15, 8, 2);
        } else if (enemy.type === 'jet') {
            // Jet
            ctx.beginPath();
            ctx.moveTo(enemy.x + enemy.width / 2, enemy.y);
            ctx.lineTo(enemy.x + enemy.width, enemy.y + enemy.height);
            ctx.lineTo(enemy.x + enemy.width / 2, enemy.y + enemy.height - 5);
            ctx.lineTo(enemy.x, enemy.y + enemy.height);
            ctx.closePath();
            ctx.fill();
        }
        
        ctx.strokeStyle = '#2d3436';
        ctx.lineWidth = 1;
        ctx.stroke();
    });
    
    // Draw boss
    if (boss) {
        ctx.save();
        
        // Boss body - large intimidating ship
        ctx.fillStyle = '#8b0000';
        ctx.fillRect(boss.x, boss.y, boss.width, boss.height);
        
        // Main core
        ctx.fillStyle = '#ff4757';
        ctx.fillRect(boss.x + 10, boss.y + 10, boss.width - 20, boss.height - 20);
        
        // Cannons
        ctx.fillStyle = '#2d3436';
        ctx.fillRect(boss.x + 10, boss.y + boss.height - 15, 12, 20);
        ctx.fillRect(boss.x + boss.width - 22, boss.y + boss.height - 15, 12, 20);
        
        // Armor plates
        ctx.fillStyle = '#5a0000';
        for (let i = 0; i < 3; i++) {
            ctx.fillRect(boss.x + 5 + i * 25, boss.y + 5, 20, 8);
        }
        
        // Energy core
        const coreGradient = ctx.createRadialGradient(
            boss.x + boss.width / 2, boss.y + boss.height / 2, 0,
            boss.x + boss.width / 2, boss.y + boss.height / 2, 15
        );
        coreGradient.addColorStop(0, '#ffffff');
        coreGradient.addColorStop(0.5, '#ff6348');
        coreGradient.addColorStop(1, '#ff4757');
        ctx.fillStyle = coreGradient;
        ctx.beginPath();
        ctx.arc(boss.x + boss.width / 2, boss.y + boss.height / 2, 12, 0, Math.PI * 2);
        ctx.fill();
        
        // Boss glow
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#ff4757';
        ctx.fill();
        ctx.shadowBlur = 0;
        
        // Health bar
        const barWidth = 60;
        const barHeight = 6;
        const barX = boss.x + boss.width / 2 - barWidth / 2;
        const barY = boss.y - 15;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        
        ctx.fillStyle = boss.health > 12 ? '#2ed573' : (boss.health > 6 ? '#ffa502' : '#ff4757');
        ctx.fillRect(barX, barY, (boss.health / boss.maxHealth) * barWidth, barHeight);
        
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, barY, barWidth, barHeight);
        
        ctx.restore();
    }
    
    // Draw boss missiles
    bossMissiles.forEach(missile => {
        ctx.fillStyle = '#ff4757';
        ctx.fillRect(missile.x, missile.y, missile.width, missile.height);
        
        // Missile tip
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(missile.x + missile.width / 2, missile.y + missile.height);
        ctx.lineTo(missile.x, missile.y + missile.height - 4);
        ctx.lineTo(missile.x + missile.width, missile.y + missile.height - 4);
        ctx.closePath();
        ctx.fill();
        
        // Trail
        ctx.fillStyle = '#ffa502';
        ctx.fillRect(missile.x + missile.width / 2 - 1, missile.y, 2, 4);
    });
    
    // Draw transformation particles
    transformationParticles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Glow effect
        ctx.shadowBlur = 15;
        ctx.shadowColor = p.color;
        ctx.fill();
        ctx.shadowBlur = 0;
    });
    ctx.globalAlpha = 1;
    
    // Draw player based on model
    const drawPlayer = () => {
        const px = player.x;
        const py = player.y;
        const pw = player.width;
        const ph = player.height;
        
        ctx.fillStyle = player.color;
        
        switch(player.model) {
            case 0: // Classic Triangle
                ctx.beginPath();
                ctx.moveTo(px + pw/2, py);
                ctx.lineTo(px + pw, py + ph);
                ctx.lineTo(px + pw/2, py + ph - 10);
                ctx.lineTo(px, py + ph);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#00a8a8';
                ctx.fillRect(px - 5, py + ph/2, 10, 15);
                ctx.fillRect(px + pw - 5, py + ph/2, 10, 15);
                break;
                
            case 1: // Stealth Fighter
                ctx.beginPath();
                ctx.moveTo(px + pw/2, py);
                ctx.lineTo(px + pw - 3, py + ph * 0.6);
                ctx.lineTo(px + pw, py + ph);
                ctx.lineTo(px + pw/2, py + ph - 5);
                ctx.lineTo(px, py + ph);
                ctx.lineTo(px + 3, py + ph * 0.6);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#00a8a8';
                ctx.fillRect(px - 8, py + ph/2, 12, 20);
                ctx.fillRect(px + pw - 4, py + ph/2, 12, 20);
                break;
                
            case 2: // X-Wing Style
                ctx.beginPath();
                ctx.moveTo(px + pw/2, py);
                ctx.lineTo(px + pw/2 + 8, py + ph * 0.3);
                ctx.lineTo(px + pw/2 + 5, py + ph);
                ctx.lineTo(px + pw/2 - 5, py + ph);
                ctx.lineTo(px + pw/2 - 8, py + ph * 0.3);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#ffa502';
                ctx.fillRect(px - 10, py + ph * 0.2, 8, 25);
                ctx.fillRect(px + pw + 2, py + ph * 0.2, 8, 25);
                ctx.fillRect(px - 10, py + ph * 0.6, 8, 25);
                ctx.fillRect(px + pw + 2, py + ph * 0.6, 8, 25);
                break;
                
            case 3: // Interceptor
                ctx.beginPath();
                ctx.moveTo(px + pw/2, py - 5);
                ctx.lineTo(px + pw, py + ph * 0.4);
                ctx.lineTo(px + pw - 5, py + ph);
                ctx.lineTo(px + pw/2, py + ph - 8);
                ctx.lineTo(px + 5, py + ph);
                ctx.lineTo(px, py + ph * 0.4);
                ctx.closePath();
                ctx.fill();
                ctx.shadowBlur = 15;
                ctx.shadowColor = player.color;
                ctx.fill();
                ctx.shadowBlur = 0;
                break;
                
            case 4: // Heavy Bomber
                ctx.fillRect(px + pw/2 - 6, py, 12, ph);
                ctx.fillStyle = '#00a8a8';
                ctx.fillRect(px - 12, py + ph * 0.3, 15, 8);
                ctx.fillRect(px + pw - 3, py + ph * 0.3, 15, 8);
                ctx.fillRect(px - 12, py + ph * 0.6, 15, 8);
                ctx.fillRect(px + pw - 3, py + ph * 0.6, 15, 8);
                ctx.fillStyle = '#ff4757';
                for(let i = 0; i < 3; i++) {
                    ctx.fillRect(px + pw/2 - 2, py + ph - 5 - i*3, 4, 2);
                }
                break;
                
            case 5: // Phoenix
                ctx.beginPath();
                ctx.moveTo(px + pw/2, py - 8);
                ctx.quadraticCurveTo(px + pw + 5, py + ph/2, px + pw/2 + 4, py + ph);
                ctx.lineTo(px + pw/2 - 4, py + ph);
                ctx.quadraticCurveTo(px - 5, py + ph/2, px + pw/2, py - 8);
                ctx.fill();
                ctx.fillStyle = '#ffa502';
                ctx.beginPath();
                ctx.arc(px + pw/2, py + ph - 5, 6, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 20;
                ctx.shadowColor = '#ffa502';
                ctx.fill();
                ctx.shadowBlur = 0;
                break;
                
            case 6: // Plasma Cruiser
                ctx.fillRect(px + 5, py + 5, pw - 10, ph - 10);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(px + 8, py + 8, pw - 16, ph - 16);
                ctx.fillStyle = player.color;
                ctx.fillRect(px + 10, py + 10, pw - 20, ph - 20);
                ctx.fillStyle = '#00d2d3';
                for(let i = 0; i < 5; i++) {
                    ctx.beginPath();
                    ctx.arc(px - 8, py + ph * 0.2 + i * 8, 3, 0, Math.PI * 2);
                    ctx.arc(px + pw + 8, py + ph * 0.2 + i * 8, 3, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.shadowBlur = 15;
                ctx.shadowColor = '#00d2d3';
                ctx.fill();
                ctx.shadowBlur = 0;
                break;
                
            case 7: // Ultimate Form
                // Main body - crystal shape
                ctx.beginPath();
                ctx.moveTo(px + pw/2, py - 10);
                ctx.lineTo(px + pw + 8, py + ph * 0.3);
                ctx.lineTo(px + pw + 5, py + ph * 0.7);
                ctx.lineTo(px + pw/2, py + ph + 5);
                ctx.lineTo(px - 5, py + ph * 0.7);
                ctx.lineTo(px - 8, py + ph * 0.3);
                ctx.closePath();
                ctx.fill();
                
                // Energy core
                const gradient = ctx.createRadialGradient(px + pw/2, py + ph/2, 0, px + pw/2, py + ph/2, 15);
                gradient.addColorStop(0, '#ffffff');
                gradient.addColorStop(0.5, player.color);
                gradient.addColorStop(1, 'transparent');
                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.arc(px + pw/2, py + ph/2, 12, 0, Math.PI * 2);
                ctx.fill();
                
                // Massive glow
                ctx.shadowBlur = 30;
                ctx.shadowColor = player.color;
                ctx.globalAlpha = 0.7;
                ctx.fill();
                ctx.shadowBlur = 0;
                ctx.globalAlpha = 1;
                break;
        }
    };
    
    drawPlayer();
    
    // Draw bullets
    bullets.forEach(bullet => {
        // Glow effect for powerful bullets
        if (bullet.power > 1) {
            ctx.shadowBlur = 10 + bullet.power * 3;
            ctx.shadowColor = '#fff700';
        }
        
        ctx.fillStyle = '#fff700';
        ctx.fillRect(bullet.x, bullet.y, bullet.width, bullet.height);
        
        // Inner bright core for thick bullets
        if (bullet.width > 6) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(bullet.x + bullet.width * 0.3, bullet.y, bullet.width * 0.4, bullet.height);
        }
        
        ctx.shadowBlur = 0;
    });
    
    // Draw explosions
    explosions.forEach(exp => {
        const gradient = ctx.createRadialGradient(exp.x, exp.y, 0, exp.x, exp.y, exp.radius);
        gradient.addColorStop(0, `rgba(255, 255, 100, ${exp.alpha})`);
        gradient.addColorStop(0.4, `rgba(255, 100, 0, ${exp.alpha})`);
        gradient.addColorStop(1, `rgba(255, 0, 0, 0)`);
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(exp.x, exp.y, exp.radius, 0, Math.PI * 2);
        ctx.fill();
    });
    
    // Draw particles
    particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
    
    // Screen flash effect
    if (screenFlash > 0) {
        const flashColor = screenFlash > 1 ? 'rgba(255, 71, 87' : 'rgba(0, 210, 211';
        ctx.fillStyle = `${flashColor}, ${Math.min(screenFlash, 1) * 0.5})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
}

// Game loop
let lastTime = 0;
let animationFrameId = null;

function gameLoop(timestamp) {
    const deltaTime = timestamp - lastTime;
    lastTime = timestamp;
    
    update(deltaTime);
    draw();
    
    if (gameState.running) {
        animationFrameId = requestAnimationFrame(gameLoop);
    }
}

// Event listeners
document.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (e.key === ' ') {
        e.preventDefault();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

document.getElementById('startBtn').addEventListener('click', () => {
    document.getElementById('instructions').style.display = 'none';
    startGame();
});

document.getElementById('restartBtn').addEventListener('click', () => {
    document.getElementById('gameOver').style.display = 'none';
    resetGame();
    startGame();
});

function startGame() {
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
    }
    gameState.running = true;
    lastTime = performance.now();
    animationFrameId = requestAnimationFrame(gameLoop);
}

function resetGame() {
    gameState.score = 0;
    gameState.distance = 0;
    gameState.fuel = 100;
    gameState.gameSpeed = 2;
    gameState.level = 1;
    gameState.bossActive = false;
    gameState.lastBossScore = 0;
    
    player.x = canvas.width / 2;
    player.y = canvas.height - 100;
    player.colorIndex = 0;
    player.color = playerColors[0];
    player.model = 0;
    player.bulletPower = 1;
    player.bulletWidth = 4;
    
    lastScoreMilestone = 0;
    screenFlash = 0;
    transformationParticles = [];
    
    bullets = [];
    enemies = [];
    fuelPickups = [];
    skullPowerups = [];
    riverBanks = [];
    explosions = [];
    particles = [];
    enemiesKilled = 0;
    nextSkullAt = 5;
    boss = null;
    bossMissiles = [];
    
    riverWidth = 200;
    riverX = canvas.width / 2 - riverWidth / 2;
    riverOffset = 0;
    riverVariation = 0;
    
    document.getElementById('score').textContent = '0';
    document.getElementById('distance').textContent = '0';
    document.getElementById('fuelBarFill').style.width = '100%';
    
    init();
}

function endGame() {
    gameState.running = false;
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }
    document.getElementById('finalScore').textContent = gameState.score;
    document.getElementById('finalDistance').textContent = Math.floor(gameState.distance);
    document.getElementById('gameOver').style.display = 'block';
}

// Initialize
init();
