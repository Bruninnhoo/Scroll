import { useEffect, useRef } from 'react';

const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';

export function RuneCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let animId;
    let runes = [];

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }

    function initRunes() {
      runes = Array.from({ length: 45 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        char: RUNES[Math.floor(Math.random() * RUNES.length)],
        size: Math.random() * 22 + 10,
        speed: Math.random() * 0.25 + 0.08,
        opacity: Math.random() * 0.12 + 0.02,
        drift: (Math.random() - 0.5) * 0.2,
        phase: Math.random() * Math.PI * 2,
        phaseSpeed: Math.random() * 0.4 + 0.2,
      }));
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const time = Date.now() / 1000;

      runes.forEach((rune) => {
        const opacity = rune.opacity * (0.4 + 0.6 * Math.sin(time * rune.phaseSpeed + rune.phase));
        ctx.font = `${rune.size}px 'Cinzel', serif`;
        ctx.fillStyle = `rgba(220, 185, 75, ${opacity})`;
        ctx.shadowColor = `rgba(220, 185, 75, ${opacity * 0.5})`;
        ctx.shadowBlur = 8;
        ctx.fillText(rune.char, rune.x, rune.y);
        ctx.shadowBlur = 0;

        rune.y -= rune.speed;
        rune.x += rune.drift;

        if (rune.y < -50) {
          rune.y = canvas.height + 50;
          rune.x = Math.random() * canvas.width;
          rune.char = RUNES[Math.floor(Math.random() * RUNES.length)];
        }
        if (rune.x < -60 || rune.x > canvas.width + 60) {
          rune.x = Math.random() * canvas.width;
        }
      });

      animId = requestAnimationFrame(draw);
    }

    resize();
    initRunes();
    draw();

    const onResize = () => {
      resize();
      initRunes();
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 3,
      }}
    />
  );
}
