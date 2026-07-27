/* =========================================================
   CARTA MELANIE - LÓGICA COMPLETA (con parejita)
   ========================================================= */

const fade            = document.getElementById('fade');
const gift            = document.getElementById('gift');
const mensajeAbre     = document.getElementById('mensaje-abre');
const canvasStars     = document.getElementById('canvas-stars');
const approachingStar = document.getElementById('approaching-star');
const warpText        = document.getElementById('warp-text');
const hintNombre      = document.getElementById('hint-nombre');
const carta           = document.getElementById('carta');
const btnContinuar    = document.getElementById('btn-continuar');
const canvasErick     = document.getElementById('canvas-erick');
const erickStar       = document.getElementById('erick-star');
const erickText       = document.getElementById('erick-text');
const hintErick       = document.getElementById('hint-erick');
const canvasExpl      = document.getElementById('canvas-explosion');
const shakeScreen     = document.getElementById('shake-screen');
const canvasMensaje   = document.getElementById('canvas-mensaje');
const canvasFinal     = document.getElementById('canvas-final');
const mensajeFinalBox = document.getElementById('mensaje-final-box');
const coupleHug       = document.getElementById('couple-hug');
const btnReiniciar    = document.getElementById('btn-reiniciar');
const heartsPortada   = document.getElementById('hearts-portada');

const vidPortada  = document.getElementById('vid-portada');
const vidSorpresa = document.getElementById('vid-sorpresa');
const vidFlotando = document.getElementById('vid-flotando');
const vidCanvas   = document.getElementById('vid-canvas');
const allVids     = [vidPortada, vidSorpresa, vidFlotando].filter(Boolean);

let currentScene  = 'portada';
let warpAnimId    = null;
let mensajeAnimId = null;
let erickAnimId   = null;
let finalAnimId   = null;
let stars         = [];
let warpSpeed     = 0.2;
let starProgress  = 0;

/* ========== CONTROL DE VIDEOS + CHROMA KEY (fondo verde) ========== */
let activeVideo   = null;
let chromaRafId   = null;
let chromaCtx     = null;
let chromaBuf     = null; // canvas offscreen a resolución del video
let chromaBufCtx  = null;

function ensureChromaBuffers(video) {
  if (!vidCanvas || !video || !video.videoWidth) return false;
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  // Render a tamaño razonable para rendimiento (máx ~560px de alto)
  const scale = Math.min(1, 560 / Math.max(vw, vh));
  const w = Math.max(2, Math.round(vw * scale));
  const h = Math.max(2, Math.round(vh * scale));

  if (!chromaBuf) {
    chromaBuf = document.createElement('canvas');
    chromaBufCtx = chromaBuf.getContext('2d', { willReadFrequently: true });
  }
  if (chromaBuf.width !== w || chromaBuf.height !== h) {
    chromaBuf.width = w;
    chromaBuf.height = h;
  }
  if (vidCanvas.width !== w || vidCanvas.height !== h) {
    vidCanvas.width = w;
    vidCanvas.height = h;
  }
  if (!chromaCtx) {
    chromaCtx = vidCanvas.getContext('2d', { alpha: true });
  }
  return true;
}

/**
 * Chroma key verde sólido.
 * excess = G - max(R,B): alto en el fondo, bajo en piel/ropa/ojos.
 * Despill: quita el tinte verde del contorno.
 */
function keyOutGreenScreen(imageData) {
  const d = imageData.data;
  const HARD = 55; // excess: transparente total
  const SOFT = 28; // excess: borde suave
  const range = HARD - SOFT;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const maxRB = r > b ? r : b;
    const excess = g - maxRB;

    // Fondo verde claro
    if (g > 90 && excess >= HARD) {
      d[i + 3] = 0;
      continue;
    }

    // Borde / anti-alias del chroma
    if (g > 60 && excess > SOFT) {
      const t = (excess - SOFT) / range;
      const fade = t < 0 ? 0 : t > 1 ? 1 : t;
      d[i + 3] = Math.round(d[i + 3] * (1 - fade));
    }

    // Despill: saca el verde del contorno sin tocar la figura
    if (d[i + 3] > 0 && g > maxRB + 8) {
      if (d[i + 3] < 240) {
        // borde semitransparente → más agresivo
        d[i + 1] = maxRB;
      } else {
        d[i + 1] = Math.round(maxRB * 0.55 + g * 0.45);
      }
    }
  }

  return imageData;
}

function drawChromaFrame() {
  chromaRafId = requestAnimationFrame(drawChromaFrame);
  const video = activeVideo;
  if (!video || video.paused || video.ended) return;
  if (!ensureChromaBuffers(video)) return;

  const w = chromaBuf.width;
  const h = chromaBuf.height;

  chromaBufCtx.drawImage(video, 0, 0, w, h);
  const frame = chromaBufCtx.getImageData(0, 0, w, h);
  keyOutGreenScreen(frame);
  chromaCtx.clearRect(0, 0, w, h);
  chromaCtx.putImageData(frame, 0, 0);
}

function startChromaLoop() {
  if (chromaRafId) cancelAnimationFrame(chromaRafId);
  if (vidCanvas) vidCanvas.classList.add('visible');
  drawChromaFrame();
}

function stopChromaLoop() {
  if (chromaRafId) {
    cancelAnimationFrame(chromaRafId);
    chromaRafId = null;
  }
  if (chromaCtx && vidCanvas) {
    chromaCtx.clearRect(0, 0, vidCanvas.width, vidCanvas.height);
  }
  if (vidCanvas) vidCanvas.classList.remove('visible');
}

function stopAllVideos() {
  activeVideo = null;
  allVids.forEach(v => {
    v.pause();
    try { v.currentTime = 0; } catch (_) {}
  });
  stopChromaLoop();
}

function playVideo(video, { loop = false } = {}) {
  if (!video) return;
  allVids.forEach(v => {
    if (v !== video) {
      v.pause();
    }
  });
  video.loop = loop;
  activeVideo = video;
  const p = video.play();
  if (p && typeof p.catch === 'function') p.catch(() => {});
  startChromaLoop();
}

function playPortada() {
  stopAllVideos();
  playVideo(vidPortada, { loop: true });
}

function playSorpresaThenFlotando() {
  stopAllVideos();
  let switched = false;

  const goFlotando = () => {
    if (switched) return;
    switched = true;
    vidSorpresa.removeEventListener('ended', goFlotando);
    playVideo(vidFlotando, { loop: true });
  };

  playVideo(vidSorpresa, { loop: false });
  vidSorpresa.addEventListener('ended', goFlotando);

  const armFallback = () => {
    const ms = (vidSorpresa.duration && isFinite(vidSorpresa.duration)
      ? vidSorpresa.duration * 1000
      : 5000) + 400;
    setTimeout(goFlotando, ms);
  };
  if (vidSorpresa.readyState >= 1) armFallback();
  else vidSorpresa.addEventListener('loadedmetadata', armFallback, { once: true });
}

function showScene(id) {
  document.querySelectorAll('.scene').forEach(s => s.classList.remove('active'));
  const el = document.getElementById('scene-' + id);
  if (el) { el.classList.add('active'); currentScene = id; }
}

function fadeTo(callback, duration = 700) {
  fade.classList.add('active');
  setTimeout(() => {
    callback();
    setTimeout(() => fade.classList.remove('active'), 40);
  }, duration);
}

/* Corazones portada */
function crearCorazonesPortada() {
  const icons = ['❤️','💕','💗','💖','💓','🥰','✨'];
  for (let i = 0; i < 22; i++) {
    const h = document.createElement('div');
    h.className = 'heart-float';
    h.textContent = icons[Math.floor(Math.random()*icons.length)];
    h.style.left = Math.random()*100 + '%';
    h.style.fontSize = (0.75 + Math.random()*1.3) + 'rem';
    h.style.animationDuration = (8 + Math.random()*11) + 's';
    h.style.animationDelay = (Math.random()*7) + 's';
    heartsPortada.appendChild(h);
  }
}

/* Clic en el corazón → sorpresa + vuelan juntos */
function abrirRegalo() {
  playSorpresaThenFlotando();

  fadeTo(() => {
    showScene('apertura');
    if (mensajeAbre) mensajeAbre.classList.add('show');

    // Tiempo de la animación de vuelo, luego galaxia (Flotando sigue de fondo)
    setTimeout(() => {
      fadeTo(() => {
        showScene('galaxia');
        iniciarViajeGalaxia();
      }, 800);
    }, 2600);
  }, 400);
}

/* Helper estrellas */
function initStars(canvas, count = 550) {
  const ctx = canvas.getContext('2d');
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random()*canvas.width - canvas.width/2,
      y: Math.random()*canvas.height - canvas.height/2,
      z: Math.random()*canvas.width,
      prevZ: 0,
      isHeart: Math.random() < 0.11
    });
  }
  return ctx;
}

/* Viaje galaxia → estrella Melanie */
function iniciarViajeGalaxia() {
  const ctx = initStars(canvasStars);
  const cx = () => canvasStars.width/2;
  const cy = () => canvasStars.height/2;

  starProgress = 0;
  approachingStar.style.transform = 'translate(-50%,-50%) scale(0.04)';
  approachingStar.style.opacity = '0';
  approachingStar.classList.remove('visible','arrived');
  hintNombre.classList.remove('show');
  warpText.classList.remove('show');

  let frame = 0;
  let phase = 'accelerate';
  warpSpeed = 0.18;

  warpText.textContent = 'Viajando juntos a la velocidad de la luz...';
  warpText.classList.add('show');

  function animate() {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0,0,canvasStars.width,canvasStars.height);
    const centerX = cx(), centerY = cy();
    frame++;

    if (phase === 'accelerate' && frame > 80) {
      phase = 'cruise';
      warpText.textContent = 'Tomados de la mano entre estrellas...';
    }
    if (phase === 'cruise' && frame > 200) {
      phase = 'approach';
      warpText.textContent = 'La estrella de Melanie se acerca...';
      approachingStar.style.opacity = '0.15';
      approachingStar.classList.add('visible');
    }
    if (phase === 'approach') {
      starProgress += 0.0042;
      if (starProgress > 1) starProgress = 1;
      const scale = 0.04 + starProgress * 0.96;
      const opacity = 0.15 + starProgress * 0.85;
      approachingStar.style.transform = `translate(-50%,-50%) scale(${scale})`;
      approachingStar.style.opacity = opacity;
      warpSpeed = Math.max(0.8, 14*(1 - starProgress*0.85));
      if (starProgress >= 1) {
        phase = 'arrived';
        approachingStar.classList.add('arrived');
        warpText.classList.remove('show');
        hintNombre.classList.add('show');
        warpSpeed = 0.35;
      }
    }
    if (phase === 'accelerate') warpSpeed += 0.045;
    if (phase === 'cruise') warpSpeed = Math.min(warpSpeed, 15.5);

    stars.forEach(star => {
      star.prevZ = star.z;
      star.z -= warpSpeed;
      if (star.z <= 0) {
        star.z = canvasStars.width;
        star.x = Math.random()*canvasStars.width - centerX;
        star.y = Math.random()*canvasStars.height - centerY;
        star.prevZ = star.z;
      }
      const sx = (star.x/star.z)*centerX + centerX;
      const sy = (star.y/star.z)*centerY + centerY;
      const px = (star.x/star.prevZ)*centerX + centerX;
      const py = (star.y/star.prevZ)*centerY + centerY;
      const depth = 1 - star.z/canvasStars.width;
      const size  = depth * (star.isHeart ? 13 : 3.2);
      const alpha = depth;

      if (star.isHeart && size > 2.5) {
        ctx.font = `${Math.max(size,7)}px serif`;
        ctx.fillStyle = `rgba(255,90,120,${alpha*0.9})`;
        ctx.fillText('♥', sx, sy);
      } else {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(255,210,210,${alpha*0.75})`;
        ctx.lineWidth = size*0.35;
        ctx.moveTo(px,py); ctx.lineTo(sx,sy); ctx.stroke();
        ctx.beginPath();
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.arc(sx,sy,Math.max(size*0.28,0.4),0,Math.PI*2);
        ctx.fill();
      }
    });
    warpAnimId = requestAnimationFrame(animate);
  }
  animate();
}

/* Clic estrella Melanie */
function onStarClick() {
  if (!approachingStar.classList.contains('arrived')) return;
  approachingStar.style.transition = 'transform 0.7s ease, opacity 0.7s ease';
  approachingStar.style.transform = 'translate(-50%,-50%) scale(1.35)';
  approachingStar.style.opacity = '0';

  setTimeout(() => {
    if (warpAnimId) cancelAnimationFrame(warpAnimId);
    fadeTo(() => {
      showScene('mensaje');
      iniciarFondoSuave(canvasMensaje, 'mensajeAnimId');
      setTimeout(() => carta.classList.add('show'), 300);
    }, 450);
  }, 600);
}

/* Fondo suave reutilizable */
function iniciarFondoSuave(canvas, animName) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  const pts = [];
  for (let i = 0; i < 180; i++) {
    pts.push({
      x: Math.random()*canvas.width,
      y: Math.random()*canvas.height,
      r: Math.random()*1.6+0.3,
      a: Math.random()*0.6+0.2,
      s: Math.random()*0.15+0.02,
      heart: Math.random() < 0.08
    });
  }
  function draw() {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    pts.forEach(p => {
      p.y -= p.s;
      if (p.y < -10) { p.y = canvas.height+10; p.x = Math.random()*canvas.width; }
      if (p.heart) {
        ctx.font = `${p.r*6}px serif`;
        ctx.fillStyle = `rgba(255,100,130,${p.a*0.7})`;
        ctx.fillText('♥', p.x, p.y);
      } else {
        ctx.beginPath();
        ctx.fillStyle = `rgba(255,220,230,${p.a})`;
        ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
        ctx.fill();
      }
    });
    if (animName === 'mensajeAnimId') mensajeAnimId = requestAnimationFrame(draw);
    else if (animName === 'finalAnimId') finalAnimId = requestAnimationFrame(draw);
  }
  draw();
}

/* Ir a estrella Erick */
function irAErick() {
  if (mensajeAnimId) cancelAnimationFrame(mensajeAnimId);
  fadeTo(() => {
    showScene('erick');
    iniciarViajeErick();
  }, 500);
}

function iniciarViajeErick() {
  const ctx = initStars(canvasErick, 500);
  const cx = () => canvasErick.width/2;
  const cy = () => canvasErick.height/2;

  let progress = 0;
  erickStar.style.transform = 'translate(-50%,-50%) scale(0.04)';
  erickStar.style.opacity = '0';
  erickStar.classList.remove('visible','arrived');
  hintErick.classList.remove('show');
  erickText.classList.remove('show');

  let frame = 0, phase = 'accelerate', speed = 0.2;
  erickText.textContent = 'Siguiendo el camino juntos...';
  erickText.classList.add('show');

  function animate() {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0,0,canvasErick.width,canvasErick.height);
    const centerX = cx(), centerY = cy();
    frame++;

    if (phase === 'accelerate' && frame > 60) {
      phase = 'cruise';
      erickText.textContent = 'Otra estrella nos espera...';
    }
    if (phase === 'cruise' && frame > 150) {
      phase = 'approach';
      erickText.textContent = 'La estrella de Erick se acerca...';
      erickStar.style.opacity = '0.15';
      erickStar.classList.add('visible');
    }
    if (phase === 'approach') {
      progress += 0.005;
      if (progress > 1) progress = 1;
      const scale = 0.04 + progress*0.96;
      const opacity = 0.15 + progress*0.85;
      erickStar.style.transform = `translate(-50%,-50%) scale(${scale})`;
      erickStar.style.opacity = opacity;
      speed = Math.max(0.7, 13*(1-progress*0.85));
      if (progress >= 1) {
        phase = 'arrived';
        erickStar.classList.add('arrived');
        erickText.classList.remove('show');
        hintErick.classList.add('show');
        speed = 0.3;
      }
    }
    if (phase === 'accelerate') speed += 0.05;
    if (phase === 'cruise') speed = Math.min(speed, 14);

    stars.forEach(star => {
      star.prevZ = star.z;
      star.z -= speed;
      if (star.z <= 0) {
        star.z = canvasErick.width;
        star.x = Math.random()*canvasErick.width - centerX;
        star.y = Math.random()*canvasErick.height - centerY;
        star.prevZ = star.z;
      }
      const sx = (star.x/star.z)*centerX + centerX;
      const sy = (star.y/star.z)*centerY + centerY;
      const px = (star.x/star.prevZ)*centerX + centerX;
      const py = (star.y/star.prevZ)*centerY + centerY;
      const depth = 1 - star.z/canvasErick.width;
      const size  = depth * (star.isHeart ? 12 : 3);
      const alpha = depth;

      if (star.isHeart && size > 2.5) {
        ctx.font = `${Math.max(size,7)}px serif`;
        ctx.fillStyle = `rgba(255,90,120,${alpha*0.9})`;
        ctx.fillText('♥', sx, sy);
      } else {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(255,200,200,${alpha*0.7})`;
        ctx.lineWidth = size*0.35;
        ctx.moveTo(px,py); ctx.lineTo(sx,sy); ctx.stroke();
        ctx.beginPath();
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.arc(sx,sy,Math.max(size*0.28,0.4),0,Math.PI*2);
        ctx.fill();
      }
    });
    erickAnimId = requestAnimationFrame(animate);
  }
  animate();
}

/* Clic Erick → explosión */
function onErickClick() {
  if (!erickStar.classList.contains('arrived')) return;
  erickStar.style.transition = 'transform 0.4s ease, opacity 0.4s ease';
  erickStar.style.transform = 'translate(-50%,-50%) scale(1.6)';

  const flash = document.createElement('div');
  flash.className = 'dbz-flash';
  document.body.appendChild(flash);
  setTimeout(() => flash.classList.add('active'), 50);

  setTimeout(() => {
    if (erickAnimId) cancelAnimationFrame(erickAnimId);
    flash.remove();
    showScene('explosion');
    iniciarExplosionDBZ();
  }, 350);
}

function iniciarExplosionDBZ() {
  const ctx = canvasExpl.getContext('2d');
  canvasExpl.width  = window.innerWidth;
  canvasExpl.height = window.innerHeight;
  const W = canvasExpl.width, H = canvasExpl.height;
  const cx = W/2, cy = H/2;

  shakeScreen.classList.add('shaking');

  const particles = [];
  const colors = ['#ff2e4d','#ff6b6b','#ffd166','#fff','#ff8c42','#ff4d6d','#ffffff','#ffaaaa'];
  for (let i = 0; i < 280; i++) {
    const angle = Math.random()*Math.PI*2;
    const speed = 3 + Math.random()*22;
    particles.push({
      x: cx, y: cy,
      vx: Math.cos(angle)*speed,
      vy: Math.sin(angle)*speed,
      life: 1,
      decay: 0.006 + Math.random()*0.01,
      size: 2 + Math.random()*7,
      color: colors[Math.floor(Math.random()*colors.length)],
      isHeart: Math.random() < 0.35
    });
  }

  const rings = [];
  for (let i = 0; i < 5; i++) {
    rings.push({ r: 10, speed: 8+i*3, life: 1, width: 4+i*2 });
  }

  let frame = 0;
  function explode() {
    ctx.fillStyle = frame < 20 ? 'rgba(255,80,80,0.15)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(0,0,W,H);

    rings.forEach(ring => {
      if (ring.life > 0) {
        ring.r += ring.speed;
        ring.life -= 0.012;
        ctx.beginPath();
        ctx.strokeStyle = `rgba(255,220,100,${ring.life*0.8})`;
        ctx.lineWidth = ring.width * ring.life;
        ctx.arc(cx,cy,ring.r,0,Math.PI*2);
        ctx.stroke();
        ctx.beginPath();
        ctx.strokeStyle = `rgba(255,50,50,${ring.life*0.5})`;
        ctx.lineWidth = ring.width*0.5*ring.life;
        ctx.arc(cx,cy,ring.r*0.85,0,Math.PI*2);
        ctx.stroke();
      }
    });

    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      p.vx *= 0.985; p.vy *= 0.985;
      p.life -= p.decay;
      if (p.life > 0) {
        ctx.globalAlpha = p.life;
        if (p.isHeart) {
          ctx.font = `${p.size*3.5}px serif`;
          ctx.fillStyle = p.color;
          ctx.fillText('♥', p.x, p.y);
        } else {
          ctx.beginPath();
          ctx.fillStyle = p.color;
          ctx.arc(p.x,p.y,p.size*p.life,0,Math.PI*2);
          ctx.fill();
        }
      }
    });
    ctx.globalAlpha = 1;

    if (frame < 25) {
      const glow = 1 - frame/25;
      ctx.beginPath();
      ctx.fillStyle = `rgba(255,255,200,${glow*0.7})`;
      ctx.arc(cx,cy,80+frame*15,0,Math.PI*2);
      ctx.fill();
    }

    frame++;
    if (frame === 45) shakeScreen.classList.remove('shaking');

    if (frame < 160) {
      requestAnimationFrame(explode);
    } else {
      fadeTo(() => {
        showScene('final');
        iniciarFondoSuave(canvasFinal, 'finalAnimId');
        setTimeout(() => {
          mensajeFinalBox.classList.add('show');
          if (coupleHug) coupleHug.classList.add('show');
        }, 350);
      }, 600);
    }
  }
  explode();
}

/* Reiniciar */
function reiniciar() {
  fadeTo(() => {
    mensajeAbre.classList.remove('show');
    carta.classList.remove('show');
    mensajeFinalBox.classList.remove('show');
    if (coupleHug) coupleHug.classList.remove('show');
    approachingStar.classList.remove('visible','arrived');
    approachingStar.style.transition = 'none';
    approachingStar.style.transform = 'translate(-50%,-50%) scale(0.04)';
    approachingStar.style.opacity = '0';
    erickStar.classList.remove('visible','arrived');
    erickStar.style.transition = 'none';
    erickStar.style.transform = 'translate(-50%,-50%) scale(0.04)';
    erickStar.style.opacity = '0';
    hintNombre.classList.remove('show');
    hintErick.classList.remove('show');
    shakeScreen.classList.remove('shaking');

    if (warpAnimId) cancelAnimationFrame(warpAnimId);
    if (mensajeAnimId) cancelAnimationFrame(mensajeAnimId);
    if (erickAnimId) cancelAnimationFrame(erickAnimId);
    if (finalAnimId) cancelAnimationFrame(finalAnimId);

    showScene('portada');
    playPortada();
  }, 550);
}

/* Eventos */
gift.addEventListener('click', abrirRegalo);
gift.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') abrirRegalo();
});
approachingStar.addEventListener('click', onStarClick);
btnContinuar.addEventListener('click', irAErick);
erickStar.addEventListener('click', onErickClick);
btnReiniciar.addEventListener('click', reiniciar);

window.addEventListener('resize', () => {
  [canvasStars, canvasErick, canvasExpl, canvasMensaje, canvasFinal].forEach(c => {
    if (c) { c.width = window.innerWidth; c.height = window.innerHeight; }
  });
});

/* Inicio */
crearCorazonesPortada();
playPortada();
