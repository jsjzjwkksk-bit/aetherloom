import { getElementDef } from './elements';
import { getFoodSpriteKey, getHeroSpriteKey, getSprite, type SpriteKey } from './spriteAtlas';
import { SURVIVAL_ITEMS } from './survivalData';
import type { HostileEntity, LivingCreature, WorldData } from './types';

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export function drawLivingCreature(
  ctx: CanvasRenderingContext2D,
  c: LivingCreature,
  world: WorldData,
  timeSec: number,
): void {
  const def = getElementDef(c.elementId, world.customElements);
  const visual = def?.visual ?? 'deer';
  const flash = Boolean(c.hitFlash && c.hitFlash > 0);
  const color = flash ? '#FFFFFF' : def?.color ?? '#B87A4B';
  const accent = def?.accentColor ?? '#FDE68A';
  const speed = Math.hypot(c.vx, c.vy);
  const moving = speed > 6;
  const seed = hashId(c.id);
  const stridePhase = timeSec * (c.mood === 'flee' ? 16 : 10) + seed * 12;
  const bob = moving
    ? Math.abs(Math.sin(stridePhase)) * (c.mood === 'flee' ? -4.2 : -2.6)
    : Math.sin(timeSec * 2.4 + seed * 10) * 0.9;
  const facingLeft = Math.cos(c.facing) < -0.05;

  ctx.save();
  ctx.translate(c.x, c.y);

  // Soft directional contact shadow
  if (visual !== 'fish') {
    const isBig = visual === 'dragon' || visual === 'golem' || visual === 'camel';
    const isTiny = visual === 'butterfly' || visual === 'firefly' || visual === 'wisp';
    const shadowScale = Math.max(0.72, 1 + bob * 0.04);
    ctx.fillStyle = isTiny ? 'rgba(10, 14, 12, 0.16)' : 'rgba(8, 12, 10, 0.34)';
    ctx.beginPath();
    ctx.ellipse(
      1,
      isTiny ? 11 : 9,
      (isBig ? 18 : isTiny ? 6 : 12.5) * shadowScale,
      (isBig ? 8.5 : isTiny ? 3 : 5.8) * shadowScale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  ctx.translate(0, bob);

  // 1. HD-2D Pixel Art Wildlife & Dimension Sprites (animated with elastic squash-and-stretch + breathing!)
  const creatureSpriteKey: SpriteKey | null =
    visual === 'deer' ||
    visual === 'fox' ||
    visual === 'sheep' ||
    visual === 'wolf' ||
    visual === 'crystal_beetle' ||
    visual === 'magma_hound'
      ? visual
      : null;

  if (creatureSpriteKey) {
    const sp = getSprite(creatureSpriteKey);
    if (sp) {
      // Ambient dimensional glow for cavern/hell wildlife
      if (visual === 'crystal_beetle' || visual === 'magma_hound') {
        const pulse = 0.85 + Math.sin(timeSec * 4 + seed * 8) * 0.15;
        const aura = ctx.createRadialGradient(0, 2, 2, 0, 2, 28 * pulse);
        aura.addColorStop(
          0,
          visual === 'crystal_beetle' ? 'rgba(56, 189, 248, 0.42)' : 'rgba(249, 115, 22, 0.46)',
        );
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 2, 28 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      const targetH =
        visual === 'deer'
          ? 52
          : visual === 'wolf' || visual === 'magma_hound'
            ? 45
            : visual === 'sheep'
              ? 39
              : 41;
      const aspect = sp.naturalWidth / sp.naturalHeight;
      const drawW = targetH * aspect;

      // Elastic squash & stretch while trotting/fleeing, calm breathing & periodic grazing dip while idle
      const stretch = moving ? Math.sin(stridePhase * 2) * (c.mood === 'flee' ? 0.08 : 0.045) : 0;
      const breath = moving ? 0 : Math.sin(timeSec * 2.5 + seed * 9) * 0.025;
      const grazeDip =
        !moving && (visual === 'deer' || visual === 'sheep') && Math.sin(timeSec * 0.65 + seed * 20) > 0.72
          ? 0.09
          : 0;
      const trotTilt = moving
        ? Math.sin(stridePhase) * (c.mood === 'flee' ? 0.11 : 0.065)
        : grazeDip * (facingLeft ? -1 : 1);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(0, 10);
      ctx.rotate(trotTilt);
      ctx.scale((facingLeft ? -1 : 1) * (1 + stretch), 1 - stretch + breath);
      if (flash) {
        ctx.filter = 'brightness(2.2) saturate(0.2)';
      }
      ctx.drawImage(sp, -drawW / 2, -targetH + 2, drawW, targetH);
      ctx.restore();

      // Startled '!' alert badge when fleeing or spooked
      if ((c.alertTimer && c.alertTimer > 0) || c.mood === 'flee') {
        ctx.save();
        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = '#18130E';
        ctx.lineWidth = 2.4;
        ctx.font = '900 14px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('!', 0, -targetH + 6);
        ctx.fillText('!', 0, -targetH + 6);
        ctx.restore();
      }

      // Wounded HP bar
      if (c.hp !== undefined && c.maxHp !== undefined && c.hp < c.maxHp && c.hp > 0) {
        const bw = 26;
        ctx.fillStyle = '#0F1215';
        ctx.fillRect(-bw / 2 - 1, -targetH + 4, bw + 2, 5);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(-bw / 2, -targetH + 5, bw * Math.max(0, c.hp / c.maxHp), 3);
      }

      ctx.restore();
      return;
    }
  }

  // 2. Articulated HD-2D NPCs (Villager, Alchemist, Desert Bard)
  if (visual === 'villager' || visual === 'alchemist' || visual === 'bard') {
    const legSwing = moving ? Math.sin(stridePhase) * 4 : 0;
    const breath = Math.sin(timeSec * 2.8 + seed * 6) * 0.7;
    const blinking = Math.sin(timeSec * 0.8 + seed * 15) > 0.96;
    const waving = c.mood === 'curious';
    const dir = facingLeft ? -1 : 1;

    ctx.save();
    // Boots
    ctx.fillStyle = '#3B2314';
    ctx.strokeStyle = '#14100E';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-4.5, 8.5 + legSwing * 0.55, 3.8, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(4.5, 8.5 - legSwing * 0.55, 3.8, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flowing robe / traveler cloak
    const bodyGrad = ctx.createLinearGradient(-10, -10, 10, 9);
    if (visual === 'alchemist') {
      bodyGrad.addColorStop(0, flash ? '#FFFFFF' : '#7E22CE');
      bodyGrad.addColorStop(1, '#3B0764');
    } else if (visual === 'bard') {
      bodyGrad.addColorStop(0, flash ? '#FFFFFF' : '#EA580C');
      bodyGrad.addColorStop(1, '#7C2D12');
    } else {
      bodyGrad.addColorStop(0, flash ? '#FFFFFF' : '#2563EB');
      bodyGrad.addColorStop(1, '#1E3A5F');
    }
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#141112';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-9, -8 + breath * 0.5);
    ctx.quadraticCurveTo(-12.5, 2, -9.5, 8);
    ctx.lineTo(9.5, 8);
    ctx.quadraticCurveTo(12.5, 2, 9, -8 + breath * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner tunic / apron & belt
    ctx.fillStyle = visual === 'alchemist' ? '#4C1D95' : visual === 'bard' ? '#FDE68A' : '#E7D8C3';
    ctx.fillRect(-4.5, -6, 9, 13);
    ctx.fillStyle = '#52341E';
    ctx.fillRect(-9.5, 0.5, 19, 3);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-2, 0.2, 4, 3.6);

    // Friendly waving arm or held prop (Lantern / Arcane Staff / Lute)
    const armWave = waving ? Math.sin(timeSec * 8.5) * 0.55 - 0.8 : Math.sin(stridePhase) * 0.2;
    ctx.save();
    ctx.translate(dir * 9.5, -4);
    ctx.rotate(dir * armWave);
    ctx.fillStyle = '#F3CFAF';
    ctx.strokeStyle = '#141112';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-2.4, -2, 4.8, 8.5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (visual === 'alchemist') {
      // Glowing arcane staff on opposite hand
      const sx = -dir * 12;
      ctx.strokeStyle = '#5C3A21';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, 9);
      ctx.lineTo(sx, -17);
      ctx.stroke();
      const orbPulse = 1 + Math.sin(timeSec * 5) * 0.16;
      const orbGlow = ctx.createRadialGradient(sx, -19, 1, sx, -19, 11 * orbPulse);
      orbGlow.addColorStop(0, 'rgba(94, 234, 212, 0.85)');
      orbGlow.addColorStop(1, 'rgba(94, 234, 212, 0)');
      ctx.fillStyle = orbGlow;
      ctx.beginPath();
      ctx.arc(sx, -19, 11 * orbPulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5EEAD4';
      ctx.strokeStyle = '#134E4A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sx, -19, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (visual === 'bard') {
      // Carved wooden oud / lute across chest + musical notes
      ctx.save();
      ctx.translate(-dir * 4, -1);
      ctx.rotate(dir * -0.45);
      ctx.fillStyle = '#B46936';
      ctx.strokeStyle = '#2B170A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 3, 5.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6E3B1B';
      ctx.fillRect(-1.5, -10, 3, 9);
      ctx.fillStyle = '#2B170A';
      ctx.beginPath();
      ctx.arc(0, 2.5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (!moving || waving) {
        const noteY = -30 - ((timeSec * 14 + seed * 10) % 14);
        const noteAlpha = 1 - ((timeSec * 14 + seed * 10) % 14) / 14;
        ctx.fillStyle = `rgba(253, 224, 71, ${noteAlpha.toFixed(2)})`;
        ctx.font = '700 12px serif';
        ctx.fillText('♪', dir * 9 + Math.sin(timeSec * 4) * 2, noteY);
      }
    } else {
      // Villager warm brass hand-lantern
      const lx = -dir * 11;
      ctx.fillStyle = '#92400E';
      ctx.fillRect(lx - 3, -4, 6, 8);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(lx - 1.8, -2.5, 3.6, 5);
    }

    // Sculpted head & expressive face
    ctx.fillStyle = '#F3CFAF';
    ctx.strokeStyle = '#141112';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, -15 + breath * 0.5, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes
    const lookX = dir * 1.8;
    if (!blinking) {
      ctx.fillStyle = '#1A1614';
      ctx.fillRect(lookX - 3.6, -15.5 + breath * 0.5, 2, 2.5);
      ctx.fillRect(lookX + 1.6, -15.5 + breath * 0.5, 2, 2.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(lookX - 3.2, -15.5 + breath * 0.5, 0.9, 0.9);
      ctx.fillRect(lookX + 2.0, -15.5 + breath * 0.5, 0.9, 0.9);
    } else {
      ctx.fillStyle = '#3F2D22';
      ctx.fillRect(lookX - 3.8, -14.5 + breath * 0.5, 2.4, 1);
      ctx.fillRect(lookX + 1.4, -14.5 + breath * 0.5, 2.4, 1);
    }

    // Distinct headwear!
    if (visual === 'alchemist') {
      // Pointed starry indigo wizard hat
      ctx.fillStyle = '#4C1D95';
      ctx.strokeStyle = '#141112';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, -21 + breath * 0.5, 12.5, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-7.5, -21 + breath * 0.5);
      ctx.quadraticCurveTo(-2, -33 + breath * 0.5, 5 * dir, -37 + breath * 0.5);
      ctx.quadraticCurveTo(6, -27 + breath * 0.5, 7.5, -21 + breath * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5EEAD4';
      ctx.fillRect(-6, -23.5 + breath * 0.5, 12, 2.2);
    } else if (visual === 'bard') {
      // Feathered crimson cap
      ctx.fillStyle = '#991B1B';
      ctx.strokeStyle = '#141112';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -18 + breath * 0.5, 8.8, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Plume feather
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(-dir * 5, -23 + breath * 0.5);
      ctx.quadraticCurveTo(-dir * 13, -31 + breath * 0.5, -dir * 8, -34 + breath * 0.5);
      ctx.quadraticCurveTo(-dir * 4, -29 + breath * 0.5, -dir * 3, -23 + breath * 0.5);
      ctx.fill();
    } else {
      // Warm straw village hat
      ctx.fillStyle = '#D4A04A';
      ctx.strokeStyle = '#3B2314';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, -20.5 + breath * 0.5, 12, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -21 + breath * 0.5, 7.2, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(-6.8, -22.2 + breath * 0.5, 13.6, 2);
    }

    ctx.restore();
  } else if (visual === 'fish') {
    // Graceful undulating koi fish with water ripple ring
    const wag = Math.sin(timeSec * 9 + seed * 12) * 0.28;
    const ripple = ((timeSec * 14 + seed * 20) % 14) + 6;
    ctx.strokeStyle = `rgba(224, 242, 254, ${(0.35 * (1 - (ripple - 6) / 14)).toFixed(2)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, ripple, ripple * 0.55, c.facing, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(c.facing);
    // Flowing forked tail
    ctx.save();
    ctx.translate(-8, 0);
    ctx.rotate(wag);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-8, -5.5);
    ctx.lineTo(-5.5, 0);
    ctx.lineTo(-8, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Pectoral fins
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.ellipse(1, -5.5, 4.5, 2.2, -0.5 + wag * 0.5, 0, Math.PI * 2);
    ctx.ellipse(1, 5.5, 4.5, 2.2, 0.5 - wag * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Koi body
    ctx.fillStyle = color;
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(1, 0, 9.5, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Koi calico markings + eye
    ctx.fillStyle = '#FFF7ED';
    ctx.beginPath();
    ctx.ellipse(-1, -1, 3.6, 2.2, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(6.5, -1.6, 1.1, 0, Math.PI * 2);
    ctx.arc(6.5, 1.6, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (visual === 'butterfly') {
    const flap = Math.abs(Math.sin(timeSec * 17 + seed * 14));
    const wingW = 0.28 + flap * 0.72;
    const hueChoice = seed < 0.34 ? ['#38BDF8', '#BAE6FD'] : seed < 0.68 ? ['#F59E0B', '#FEF08A'] : ['#F472B6', '#FBCFE8'];
    ctx.translate(0, -10 + Math.sin(timeSec * 5 + seed * 9) * 3);
    ctx.rotate(c.facing + Math.PI / 2);
    ctx.scale(wingW, 1);

    ctx.fillStyle = hueChoice[0];
    ctx.strokeStyle = '#1E1B4B';
    ctx.lineWidth = 1.1;
    // Upper wings
    ctx.beginPath();
    ctx.ellipse(-6, -3.5, 6.2, 5.2, -0.35, 0, Math.PI * 2);
    ctx.ellipse(6, -3.5, 6.2, 5.2, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Lower wings
    ctx.fillStyle = hueChoice[1];
    ctx.beginPath();
    ctx.ellipse(-4.5, 3.5, 4.4, 4.0, 0.3, 0, Math.PI * 2);
    ctx.ellipse(4.5, 3.5, 4.4, 4.0, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Body
    ctx.fillStyle = '#1E1B4B';
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.4, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (visual === 'owl') {
    // Feathered Moon Owl with sweeping barred wings & golden eyes
    const flap = Math.sin(timeSec * 7.5 + seed * 10);
    ctx.translate(0, -12 + flap * 2.4);
    ctx.scale(facingLeft ? -1 : 1, 1);

    // Sweeping wings
    ctx.fillStyle = '#7C6552';
    ctx.strokeStyle = '#241B14';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(-17, -10 - flap * 8, -22, -1 - flap * 5);
    ctx.quadraticCurveTo(-13, 5, -4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.quadraticCurveTo(17, -10 - flap * 8, 22, -1 - flap * 5);
    ctx.quadraticCurveTo(13, 5, 4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Plumage body
    ctx.fillStyle = '#A88E76';
    ctx.beginPath();
    ctx.ellipse(0, 1, 8.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EFE5D8';
    ctx.beginPath();
    ctx.ellipse(1, 3, 5.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ear tufts + glowing amber owl eyes
    ctx.fillStyle = '#6B5443';
    ctx.beginPath();
    ctx.moveTo(-6, -7);
    ctx.lineTo(-9, -13);
    ctx.lineTo(-2, -9);
    ctx.moveTo(6, -7);
    ctx.lineTo(9, -13);
    ctx.lineTo(2, -9);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(-2.5, -4, 2.3, 0, Math.PI * 2);
    ctx.arc(3.5, -4, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(-2.3, -4, 1.1, 0, Math.PI * 2);
    ctx.arc(3.7, -4, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(-0.5, -2);
    ctx.lineTo(1.5, -2);
    ctx.lineTo(0.5, 1);
    ctx.closePath();
    ctx.fill();
  } else if (visual === 'phoenix' || visual === 'dragon') {
    const isDragon = visual === 'dragon';
    const flap = Math.sin(timeSec * (isDragon ? 5.8 : 8.5) + seed * 10);
    ctx.translate(0, -16 + flap * 3.5);
    ctx.rotate(c.facing);

    // Radiant flight aura
    const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, isDragon ? 34 : 26);
    aura.addColorStop(0, isDragon ? 'rgba(16, 185, 129, 0.34)' : 'rgba(251, 146, 60, 0.42)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, isDragon ? 34 : 26, 0, Math.PI * 2);
    ctx.fill();

    // Undulating serpentine tail / flame plumes
    ctx.strokeStyle = isDragon ? '#047857' : '#F97316';
    ctx.lineWidth = isDragon ? 5 : 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.quadraticCurveTo(-18, Math.sin(timeSec * 6) * 8, isDragon ? -30 : -24, Math.cos(timeSec * 6) * 7);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Grand sweeping wings
    const wingSpan = isDragon ? 30 : 24;
    const wingBeat = 1 - flap * 0.32;
    ctx.fillStyle = color;
    ctx.strokeStyle = '#141112';
    ctx.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(4, side * 3);
      ctx.quadraticCurveTo(10, side * wingSpan * 0.65 * wingBeat, -4, side * wingSpan * wingBeat);
      ctx.quadraticCurveTo(-12, side * wingSpan * 0.55 * wingBeat, -10, side * 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(2, side * 4);
      ctx.lineTo(-2, side * wingSpan * 0.72 * wingBeat);
      ctx.lineTo(-7, side * 4);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
    }

    // Torso + horned/crested head
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(2, 0, isDragon ? 13 : 10, isDragon ? 5.5 : 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(13, 0, isDragon ? 6.5 : 5, isDragon ? 4.2 : 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Eyes
    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(14, -2.5, 2.2, 1.8);
    ctx.fillRect(14, 0.8, 2.2, 1.8);
  } else if (visual === 'firefly' || visual === 'wisp') {
    const hoverY = -10 + Math.sin(timeSec * 4.2 + seed * 10) * 4;
    const pulse = 1 + Math.sin(timeSec * 6.5 + seed * 8) * 0.22;
    const outer = ctx.createRadialGradient(0, hoverY, 1, 0, hoverY, (visual === 'wisp' ? 18 : 13) * pulse);
    outer.addColorStop(0, '#FFFFFF');
    outer.addColorStop(0.35, color);
    outer.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(0, hoverY, (visual === 'wisp' ? 18 : 13) * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Ethereal comet tail & orbiting sparkle
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, hoverY, visual === 'wisp' ? 4.2 : 2.8, 0, Math.PI * 2);
    ctx.fill();
    const orbitA = timeSec * 4 + seed * 10;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(Math.cos(orbitA) * 8, hoverY + Math.sin(orbitA) * 5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (visual === 'camel') {
    // Articulated Caravan Camel with ornate desert saddle blanket
    const leg = moving ? Math.sin(stridePhase) * 4 : 0;
    ctx.scale(facingLeft ? -1 : 1, 1);

    ctx.strokeStyle = '#9C6F3D';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, 1);
    ctx.lineTo(-9 - leg * 0.6, 10);
    ctx.moveTo(-3, 1);
    ctx.lineTo(-2 + leg * 0.6, 10);
    ctx.moveTo(6, 1);
    ctx.lineTo(5 + leg * 0.6, 10);
    ctx.moveTo(10, 1);
    ctx.lineTo(11 - leg * 0.6, 10);
    ctx.stroke();

    // Body + desert hump
    ctx.fillStyle = flash ? '#FFFFFF' : '#C9975B';
    ctx.strokeStyle = '#3B2512';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -3, 14, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-1, -10, 7.2, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ornate crimson & gold caravan rug blanket
    ctx.fillStyle = '#B91C1C';
    ctx.beginPath();
    ctx.roundRect(-8, -12, 14, 9, 3);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(-6.5, -10.5, 11, 6);

    // Curved neck & expressive head
    ctx.strokeStyle = '#C9975B';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(10, -4);
    ctx.quadraticCurveTo(16, -6, 17, -14);
    ctx.stroke();
    ctx.fillStyle = '#D9AC72';
    ctx.strokeStyle = '#3B2512';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(19.5, -15, 5.2, 3.6, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.arc(20.5, -15.6, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Friendly Crystal Golem guardian
    const stomp = moving ? Math.sin(stridePhase) * 3 : 0;
    ctx.fillStyle = flash ? '#FFFFFF' : '#64748B';
    ctx.strokeStyle = '#14171F';
    ctx.lineWidth = 2;
    // Heavy legs
    ctx.beginPath();
    ctx.roundRect(-10, 1 + stomp * 0.4, 7, 9, 2);
    ctx.roundRect(3, 1 - stomp * 0.4, 7, 9, 2);
    ctx.fill();
    ctx.stroke();
    // Stone torso
    const gGrad = ctx.createLinearGradient(-13, -18, 13, 6);
    gGrad.addColorStop(0, flash ? '#FFFFFF' : '#94A3B8');
    gGrad.addColorStop(1, '#334155');
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.roundRect(-13, -17, 26, 20, 6);
    ctx.fill();
    ctx.stroke();
    // Crystal chest heart & glowing rune eyes
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(5, -5);
    ctx.lineTo(0, 1);
    ctx.lineTo(-5, -5);
    ctx.closePath();
    ctx.fill();
    // Floating heavy fists
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(-20, -10 - stomp * 0.5, 7, 11, 3);
    ctx.roundRect(13, -10 + stomp * 0.5, 7, 11, 3);
    ctx.fill();
    ctx.stroke();
    // Head & bright eyes
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.roundRect(-7, -24, 14, 9, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5EEAD4';
    ctx.fillRect(-4.5, -21, 3, 2.5);
    ctx.fillRect(1.5, -21, 3, 2.5);
  }

  ctx.restore();
}

export function drawCreatureSpeechBubble(
  ctx: CanvasRenderingContext2D,
  c: LivingCreature,
): void {
  if (!c.speechText || !c.speechTimer || c.speechTimer <= 0) return;
  ctx.save();
  ctx.font = '700 12px "Plus Jakarta Sans", "Tajawal", sans-serif';
  const textW = Math.min(310, ctx.measureText(c.speechText).width + 26);
  const bx = c.x - textW / 2;
  const by = c.y - 68;
  // Soft atmospheric drop shadow
  ctx.fillStyle = 'rgba(4, 8, 6, 0.45)';
  ctx.beginPath();
  ctx.roundRect(bx + 2, by + 3, textW, 28, 7);
  ctx.fill();
  // Crisp parchment-dark bubble
  ctx.fillStyle = 'rgba(16, 21, 19, 0.96)';
  ctx.strokeStyle = 'rgba(218, 178, 102, 0.95)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(bx, by, textW, 28, 7);
  ctx.fill();
  ctx.stroke();
  // Speech pointer triangle
  ctx.beginPath();
  ctx.moveTo(c.x - 5, by + 27);
  ctx.lineTo(c.x + 5, by + 27);
  ctx.lineTo(c.x, by + 33);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FBF6EA';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(c.speechText, c.x, by + 14, textW - 14);
  ctx.restore();
}

export function drawHostileEntity(
  ctx: CanvasRenderingContext2D,
  h: HostileEntity,
  timeSec: number,
): void {
  const seed = hashId(h.id);
  const facingLeft = Math.cos(h.facing) < -0.05;
  const dir = facingLeft ? -1 : 1;
  const speed = Math.hypot(h.vx, h.vy);
  const stride = timeSec * (h.aiState === 'chase' ? 12 : 7) + seed * 12;
  const windup = h.aiState === 'windup';
  const attacking = h.aiState === 'attack';

  // 1. Crisp Combat Telegraph Indicator during windup
  if (windup) {
    ctx.save();
    if (h.isBoss) {
      const pulse = 0.52 + Math.sin(timeSec * 22) * 0.34;
      const g = ctx.createRadialGradient(h.telegraphX, h.telegraphY, 12, h.telegraphX, h.telegraphY, 88);
      g.addColorStop(0, 'rgba(239, 68, 68, 0.08)');
      g.addColorStop(0.85, `rgba(239, 68, 68, ${(0.28 * pulse).toFixed(2)})`);
      g.addColorStop(1, 'rgba(239, 68, 68, 0.5)');
      ctx.fillStyle = g;
      ctx.strokeStyle = `rgba(254, 202, 202, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(h.telegraphX, h.telegraphY, 86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (
      h.archetype === 'bone_archer' ||
      h.archetype === 'ember_imp' ||
      h.archetype === 'sky_sentinel'
    ) {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.78)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(h.x, h.y);
      ctx.lineTo(h.telegraphX, h.telegraphY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(h.telegraphX, h.telegraphY, 7, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const p = 0.5 + Math.sin(timeSec * 20) * 0.35;
      ctx.strokeStyle = `rgba(248, 113, 113, ${p.toFixed(2)})`;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius + 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(h.x, h.y);

  // KO dissolve/shrink
  if (h.aiState === 'ko') {
    const ratio = Math.max(0, h.koTimer / 0.38);
    ctx.globalAlpha = ratio;
    ctx.scale(ratio * 1.15, ratio * 0.85);
  }

  // Ground contact shadow
  ctx.fillStyle = 'rgba(6, 8, 12, 0.46)';
  ctx.beginPath();
  ctx.ellipse(0, h.radius * 0.65, h.radius * 1.05, h.radius * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = h.hitFlash > 0;
  const bob = Math.sin(stride) * (h.isBoss ? 3.2 : speed > 8 ? 2.4 : 1.2);
  const lunge = attacking ? 6 : windup ? -3 : 0;
  ctx.translate(Math.cos(h.facing) * lunge, bob + Math.sin(h.facing) * lunge * 0.5);

  switch (h.archetype) {
    case 'shadow_stalker': {
      // Hunched nocturnal wraith with tattered flowing cloak, horned cowl & scythe claws
      const cloakWave = Math.sin(timeSec * 8 + seed * 10) * 3.5;
      // Dark shadowy ground mist
      const mist = ctx.createRadialGradient(0, 4, 2, 0, 4, 24);
      mist.addColorStop(0, 'rgba(88, 28, 135, 0.38)');
      mist.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mist;
      ctx.beginPath();
      ctx.arc(0, 4, 24, 0, Math.PI * 2);
      ctx.fill();

      // Tattered cloak body
      const cloakG = ctx.createLinearGradient(0, -18, 0, 14);
      cloakG.addColorStop(0, flash ? '#FFFFFF' : '#3B1E54');
      cloakG.addColorStop(1, '#120B1C');
      ctx.fillStyle = cloakG;
      ctx.strokeStyle = '#09060E';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.quadraticCurveTo(-16, 4, -13 + cloakWave * 0.5, 13);
      ctx.lineTo(-5, 9);
      ctx.lineTo(0 + cloakWave * 0.4, 15);
      ctx.lineTo(6, 9);
      ctx.lineTo(13 - cloakWave * 0.5, 13);
      ctx.quadraticCurveTo(16, 4, 12, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Articulated shadow scythe-claws
      const clawRaise = windup ? -0.9 : attacking ? 0.85 : Math.sin(stride) * 0.25;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 12, -4);
        ctx.rotate(side * (0.4 + clawRaise));
        ctx.fillStyle = flash ? '#FFFFFF' : '#1E152E';
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * 10, -4, side * 13, 8);
        ctx.quadraticCurveTo(side * 5, 4, 0, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Horned dark cowl & blazing crimson eyes
      ctx.fillStyle = flash ? '#FFFFFF' : '#241438';
      ctx.strokeStyle = '#09060E';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -14, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Swept shadow horns
      ctx.beginPath();
      ctx.moveTo(-7, -19);
      ctx.lineTo(-14, -27);
      ctx.lineTo(-3, -22);
      ctx.moveTo(7, -19);
      ctx.lineTo(14, -27);
      ctx.lineTo(3, -22);
      ctx.fill();
      // Glowing crimson eyes
      ctx.fillStyle = '#FB7185';
      ctx.shadowColor = '#F43F5E';
      ctx.shadowBlur = 6;
      ctx.fillRect(dir * 1.5 - 4.5, -15, 3.2, 2.4);
      ctx.fillRect(dir * 1.5 + 1.5, -15, 3.2, 2.4);
      ctx.shadowBlur = 0;
      break;
    }

    case 'bone_archer': {
      // Articulated skeleton marksman with ribcage, hooded skull, quiver & drawn bow
      const leg = Math.sin(stride) * 3.5;
      ctx.strokeStyle = flash ? '#FFFFFF' : '#E2E8F0';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      // Bony legs
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.lineTo(-5, 11 + leg * 0.5);
      ctx.moveTo(4, 2);
      ctx.lineTo(5, 11 - leg * 0.5);
      ctx.stroke();

      // Ragged dark archer cloak behind torso
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-9, -10);
      ctx.lineTo(-12, 8);
      ctx.lineTo(12, 8);
      ctx.lineTo(9, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Spine & exposed ribcage
      ctx.strokeStyle = flash ? '#FFFFFF' : '#F1F5F9';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 3);
      ctx.moveTo(-6, -7);
      ctx.lineTo(6, -7);
      ctx.moveTo(-5.5, -3.5);
      ctx.lineTo(5.5, -3.5);
      ctx.moveTo(-4.5, 0);
      ctx.lineTo(4.5, 0);
      ctx.stroke();

      // Skull & dark sockets with red glow
      ctx.fillStyle = flash ? '#FFFFFF' : '#F1F5F9';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(0, -16, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-4, -10, 8, 3);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(dir * 1.5 - 4.2, -17.5, 3, 3);
      ctx.fillRect(dir * 1.5 + 1.2, -17.5, 3, 3);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(dir * 1.5 - 3.3, -16.6, 1.4, 1.4);
      ctx.fillRect(dir * 1.5 + 2.1, -16.6, 1.4, 1.4);

      // Animated aimed bow & notched glowing arrow!
      ctx.save();
      ctx.translate(0, -4);
      ctx.rotate(h.facing);
      const drawPull = windup ? 5.5 : 0;
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(11, 0, 11, -1.1, 1.1);
      ctx.stroke();
      // Bowstring
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(11 + Math.cos(-1.1) * 11, Math.sin(-1.1) * 11);
      ctx.lineTo(14 - drawPull, 0);
      ctx.lineTo(11 + Math.cos(1.1) * 11, Math.sin(1.1) * 11);
      ctx.stroke();
      // Arrow
      ctx.strokeStyle = windup ? '#FCA5A5' : '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(14 - drawPull, 0);
      ctx.lineTo(25 - drawPull * 0.4, 0);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'cave_spider': {
      // 8 multi-jointed animated spider legs + crystalline chitin abdomen + fangs & 6 cyan eyes
      ctx.save();
      ctx.rotate(h.facing + Math.PI / 2);

      // 8 articulated two-segment spider legs
      ctx.strokeStyle = '#0B1120';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        for (let l = 0; l < 4; l += 1) {
          const offset = (l - 1.5) * 4.5;
          const gait = Math.sin(stride * 1.35 + l * 1.6 + (side > 0 ? Math.PI : 0)) * 3.5;
          const kneeX = side * 12;
          const kneeY = offset - 3 + gait * 0.6;
          const footX = side * 20;
          const footY = offset + 4 + gait;
          ctx.beginPath();
          ctx.moveTo(side * 5, offset);
          ctx.lineTo(kneeX, kneeY);
          ctx.lineTo(footX, footY);
          ctx.stroke();
        }
      }

      // Swollen segmented abdomen with glowing sapphire cavern markings
      const abGrad = ctx.createRadialGradient(-2, 6, 2, 0, 7, 13);
      abGrad.addColorStop(0, flash ? '#FFFFFF' : '#334155');
      abGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = abGrad;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 7, 10.5, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing crystal hourglass pattern on abdomen
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(4.2, 6.5);
      ctx.lineTo(0, 12.5);
      ctx.lineTo(-4.2, 6.5);
      ctx.closePath();
      ctx.fill();

      // Cephalothorax head + venomous mandibles
      ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
      ctx.beginPath();
      ctx.arc(0, -6, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Fangs
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-3.5, -11);
      ctx.lineTo(-2, -16);
      ctx.moveTo(3.5, -11);
      ctx.lineTo(2, -16);
      ctx.stroke();

      // 6 glinting cyan spider eyes
      ctx.fillStyle = '#7DD3FC';
      for (const [ex, ey, er] of [[-3, -9, 1.5], [3, -9, 1.5], [-5.2, -7.5, 1.1], [5.2, -7.5, 1.1], [-1.2, -10.5, 1.1], [1.2, -10.5, 1.1]]) {
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'crystal_golem_hostile':
    case 'magma_brute': {
      const isMagma = h.archetype === 'magma_brute';
      const stomp = Math.sin(stride) * 3.5;
      const slamLift = windup ? -11 : attacking ? 7 : 0;

      // Ground heat/crystal aura
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
      aura.addColorStop(0, isMagma ? 'rgba(249, 115, 22, 0.36)' : 'rgba(168, 85, 247, 0.34)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();

      // Heavy armored legs
      ctx.fillStyle = isMagma ? '#291512' : '#2E1F47';
      ctx.strokeStyle = '#0A0A0E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, 3 + stomp * 0.45, 9, 11, 2.5);
      ctx.roundRect(3, 3 - stomp * 0.45, 9, 11, 2.5);
      ctx.fill();
      ctx.stroke();

      // Massive armored hull
      const hullG = ctx.createLinearGradient(-16, -20, 16, 10);
      if (isMagma) {
        hullG.addColorStop(0, flash ? '#FFFFFF' : '#7C2D12');
        hullG.addColorStop(0.5, '#431407');
        hullG.addColorStop(1, '#1C0A06');
      } else {
        hullG.addColorStop(0, flash ? '#FFFFFF' : '#7E22CE');
        hullG.addColorStop(0.5, '#4C1D95');
        hullG.addColorStop(1, '#1E1B4B');
      }
      ctx.fillStyle = hullG;
      ctx.beginPath();
      ctx.roundRect(-16, -18, 32, 24, 6);
      ctx.fill();
      ctx.stroke();

      // Glowing core & lava/crystal fissures
      ctx.fillStyle = isMagma ? '#FB923C' : '#E879F9';
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(6.5, -5);
      ctx.lineTo(0, 2);
      ctx.lineTo(-6.5, -5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, -5.5, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Shoulder crystal spikes or volcanic horns
      ctx.fillStyle = isMagma ? '#F59E0B' : '#C084FC';
      ctx.beginPath();
      ctx.moveTo(-14, -16);
      ctx.lineTo(-22, -28);
      ctx.lineTo(-7, -18);
      ctx.moveTo(14, -16);
      ctx.lineTo(22, -28);
      ctx.lineTo(7, -18);
      ctx.fill();
      ctx.stroke();

      // Heavy stomping gauntlets / magma mace
      ctx.fillStyle = isMagma ? '#451A03' : '#3B0764';
      ctx.beginPath();
      ctx.roundRect(-24, -11 + slamLift - stomp * 0.4, 9, 15, 3);
      ctx.roundRect(15, -11 + slamLift + stomp * 0.4, 9, 15, 3);
      ctx.fill();
      ctx.stroke();
      if (isMagma) {
        // Blazing lava war-mace
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(19.5, 4 + slamLift, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Armored helm & glowing visor eyes
      ctx.fillStyle = isMagma ? '#291512' : '#312E81';
      ctx.beginPath();
      ctx.roundRect(-9, -26, 18, 10, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-5.5, -22.5, 4, 2.8);
      ctx.fillRect(1.5, -22.5, 4, 2.8);
      break;
    }

    case 'ember_imp': {
      // Winged fiery demon sprite with bat wings, curled tail, horns & fireballs
      const flap = Math.sin(timeSec * 15 + seed * 10);
      ctx.translate(0, -8 + flap * 2.5);

      // Flame aura
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
      aura.addColorStop(0, 'rgba(251, 146, 60, 0.48)');
      aura.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();

      // Leathery flapping bat wings
      ctx.fillStyle = '#7F1D1D';
      ctx.strokeStyle = '#1C0A06';
      ctx.lineWidth = 1.5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 5, -3);
        ctx.lineTo(side * 19, -12 - flap * 6);
        ctx.lineTo(side * 16, 2 - flap * 3);
        ctx.lineTo(side * 11, -1);
        ctx.lineTo(side * 6, 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Curling barbed tail
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.quadraticCurveTo(-dir * 12, 13, -dir * 14, 5 + Math.sin(timeSec * 7) * 3);
      ctx.stroke();

      // Imp body & head
      ctx.fillStyle = flash ? '#FFFFFF' : '#DC2626';
      ctx.strokeStyle = '#1A0707';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -11, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Curved demon horns + flame crown
      ctx.fillStyle = '#291512';
      ctx.beginPath();
      ctx.moveTo(-5, -16);
      ctx.lineTo(-10, -24);
      ctx.lineTo(-2, -18);
      ctx.moveTo(5, -16);
      ctx.lineTo(10, -24);
      ctx.lineTo(2, -18);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(dir * 1.2 - 4, -12.5, 2.8, 2.4);
      ctx.fillRect(dir * 1.2 + 1.2, -12.5, 2.8, 2.4);

      // Charging fireball hands during windup
      if (windup) {
        const fbR = 5 + Math.sin(timeSec * 25) * 1.6;
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(Math.cos(h.facing) * 14, Math.sin(h.facing) * 14 - 4, fbR, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'sky_sentinel': {
      // Gilded celestial Aether automaton with 4 orbiting rune wings & halo
      const hover = Math.sin(timeSec * 4.5 + seed * 8) * 3;
      ctx.translate(0, -8 + hover);

      // Rotating golden halo ring
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, -18, 12, 4, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 4 floating angelic rune wings
      const wingSpread = Math.sin(timeSec * 6 + seed * 6) * 0.16;
      for (const side of [-1, 1]) {
        for (const tier of [-1, 1]) {
          ctx.save();
          ctx.translate(side * 12, tier * 4 - 2);
          ctx.rotate(side * (tier * 0.35 + wingSpread));
          ctx.fillStyle = '#E0F2FE';
          ctx.strokeStyle = '#0369A1';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(side * 14, -5);
          ctx.lineTo(side * 10, 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Armored porcelain-and-gold diamond chassis
      const coreG = ctx.createLinearGradient(-12, -14, 12, 12);
      coreG.addColorStop(0, flash ? '#FFFFFF' : '#F8FAFC');
      coreG.addColorStop(0.5, '#38BDF8');
      coreG.addColorStop(1, '#0369A1');
      ctx.fillStyle = coreG;
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(11, -2);
      ctx.lineTo(0, 13);
      ctx.lineTo(-11, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing prism eye
      ctx.fillStyle = windup ? '#FEF08A' : '#5EEAD4';
      ctx.beginPath();
      ctx.arc(0, -3, windup ? 5.2 : 3.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'boss_ashen_overlord': {
      // Epic Volcanic Warlord Raid Boss!
      const slamLift = windup ? -16 : attacking ? 10 : 0;
      const capeWave = Math.sin(timeSec * 6) * 5;

      // Blazing infernal aura
      const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, h.radius * 1.9);
      aura.addColorStop(0, 'rgba(251, 146, 60, 0.45)');
      aura.addColorStop(0.6, 'rgba(185, 28, 28, 0.22)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Flowing molten cape
      ctx.fillStyle = '#7F1D1D';
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, -18);
      ctx.quadraticCurveTo(-34, 8, -26 + capeWave, 28);
      ctx.lineTo(0, 22);
      ctx.lineTo(26 - capeWave, 28);
      ctx.quadraticCurveTo(34, 8, 22, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Armored obsidian warlord body
      const bodyG = ctx.createLinearGradient(-24, -26, 24, 24);
      bodyG.addColorStop(0, flash ? '#FFFFFF' : '#451A1A');
      bodyG.addColorStop(0.5, '#291212');
      bodyG.addColorStop(1, '#120707');
      ctx.fillStyle = bodyG;
      ctx.strokeStyle = '#090404';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-24, -24, 48, 42, 12);
      ctx.fill();
      ctx.stroke();

      // Glowing molten furnace ribcage
      ctx.strokeStyle = flash ? '#FEF9C3' : '#FB923C';
      ctx.lineWidth = 3.2;
      for (const ry of [-11, -3, 5]) {
        ctx.beginPath();
        ctx.moveTo(-14, ry);
        ctx.quadraticCurveTo(0, ry + 4, 14, ry);
        ctx.stroke();
      }

      // Colossal Jagged Flame Greatsword
      ctx.save();
      ctx.translate(25, -4 + slamLift);
      ctx.rotate(windup ? -0.85 : attacking ? 1.15 : 0.22);
      const swG = ctx.createLinearGradient(0, -34, 0, 12);
      swG.addColorStop(0, '#FEF08A');
      swG.addColorStop(0.5, '#F97316');
      swG.addColorStop(1, '#7C2D12');
      ctx.fillStyle = swG;
      ctx.strokeStyle = '#1A0808';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, 6);
      ctx.lineTo(-6, -34);
      ctx.lineTo(0, -44);
      ctx.lineTo(6, -34);
      ctx.lineTo(4, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-10, 4, 20, 4.5);
      ctx.restore();

      // Crowned horned volcanic helm
      ctx.fillStyle = '#1F0C0C';
      ctx.beginPath();
      ctx.roundRect(-15, -38, 30, 18, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-14, -34);
      ctx.lineTo(-30, -52);
      ctx.lineTo(-8, -38);
      ctx.moveTo(14, -34);
      ctx.lineTo(30, -52);
      ctx.lineTo(8, -38);
      ctx.fill();
      ctx.stroke();

      // Burning eyes
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-9, -31, 6, 4.5);
      ctx.fillRect(3, -31, 6, 4.5);

      // Orbiting volcanic ember shards
      for (let i = 0; i < 4; i += 1) {
        const oa = timeSec * 2.4 + (i / 4) * Math.PI * 2;
        ctx.fillStyle = i % 2 === 0 ? '#FDE047' : '#FB923C';
        ctx.beginPath();
        ctx.arc(Math.cos(oa) * 38, -6 + Math.sin(oa) * 18, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'boss_aether_leviathan': {
      // Colossal Celestial Winged Sky-Dragon Raid Boss!
      const flap = Math.sin(timeSec * 5.8) * 10;

      // Celestial starlight aura
      const aura = ctx.createRadialGradient(0, -4, 6, 0, -4, h.radius * 2.1);
      aura.addColorStop(0, 'rgba(94, 234, 212, 0.42)');
      aura.addColorStop(0.55, 'rgba(56, 189, 248, 0.18)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -4, h.radius * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Undulating multi-segment celestial serpent tail
      for (let seg = 4; seg >= 1; seg -= 1) {
        const sx = Math.sin(timeSec * 4 - seg * 0.8) * (seg * 4.5);
        const sy = seg * 10 + 4;
        const sr = Math.max(6, 18 - seg * 2.6);
        ctx.fillStyle = seg % 2 === 0 ? '#0F766E' : '#14B8A6';
        ctx.strokeStyle = '#082F49';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Grand sweeping crystalline-feathered wings
      ctx.fillStyle = flash ? '#FFFFFF' : '#0D9488';
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 12, -8);
        ctx.quadraticCurveTo(side * 42, -26 + flap, side * 52, -4 + flap * 1.2);
        ctx.quadraticCurveTo(side * 34, 14 + flap * 0.5, side * 12, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Core celestial torso + golden crest head
      const lGrad = ctx.createRadialGradient(-4, -8, 4, 0, -4, 24);
      lGrad.addColorStop(0, flash ? '#FFFFFF' : '#99F6E4');
      lGrad.addColorStop(0.6, '#14B8A6');
      lGrad.addColorStop(1, '#0F766E');
      ctx.fillStyle = lGrad;
      ctx.strokeStyle = '#082F49';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -4, h.radius * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating golden solar halo crest
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, -12, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FEF9C3';
      ctx.fillRect(-9, -8, 5.5, 4.5);
      ctx.fillRect(3.5, -8, 5.5, 4.5);

      for (let i = 0; i < 5; i += 1) {
        const oa = timeSec * 2.2 + (i / 5) * Math.PI * 2;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(Math.cos(oa) * 42, -6 + Math.sin(oa) * 20, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();

  // Crisp HP bar for wounded non-boss hostiles
  if (!h.isBoss && h.hp < h.maxHp && h.aiState !== 'ko') {
    const bw = 34;
    const bx = h.x - bw / 2;
    const by = h.y - h.radius - 22;
    ctx.fillStyle = 'rgba(11, 14, 18, 0.92)';
    ctx.beginPath();
    ctx.roundRect(bx - 1.5, by - 1.5, bw + 3, 7, 3);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw * Math.max(0, h.hp / h.maxHp), 4, 2);
    ctx.fill();
  }
}

export function drawExplorerAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  walkPhase: number,
  color: string,
  name: string,
  isRemote: boolean,
  armorDefense: number,
  equippedItemId: string | null | undefined,
  attackSwingTimer: number,
  invulnTimer: number,
  timeSec: number,
  eatAnimTimer = 0,
  eatItemId: string | null = null,
  remoteHpRatio?: number,
): void {
  const isMoving = walkPhase > 0;
  const bob = isMoving ? Math.abs(Math.sin(walkPhase)) * -2.8 : 0;
  const strideStretch = isMoving ? Math.sin(walkPhase * 2) * 0.045 : 0;
  const breath = Math.sin(timeSec * 2.8) * 0.022;
  const isSwinging = attackSwingTimer > 0;
  const swingProgress = isSwinging ? Math.max(0, Math.min(1, 1 - attackSwingTimer / 0.22)) : 0;
  const lunge = isSwinging ? Math.sin(swingProgress * Math.PI) * 5.8 : 0;
  const lungeX = Math.cos(facing) * lunge;
  const lungeY = Math.sin(facing) * lunge;

  const isEating = eatAnimTimer > 0;
  const munch = isEating ? Math.sin(eatAnimTimer * 28) * 2.2 : 0;

  ctx.save();
  ctx.translate(x + lungeX, y + lungeY);

  if (invulnTimer > 0 && Math.floor(invulnTimer * 18) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  // Soft ground contact shadow
  ctx.fillStyle = 'rgba(5, 8, 12, 0.45)';
  ctx.beginPath();
  ctx.ellipse(1.5, 14, 16, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm emerald heal glow while eating food!
  if (isEating) {
    const eatAlpha = Math.min(1, eatAnimTimer / 0.25) * 0.42;
    const healHalo = ctx.createRadialGradient(0, -6, 4, 0, -6, 34);
    healHalo.addColorStop(0, `rgba(74, 222, 128, ${eatAlpha.toFixed(2)})`);
    healHalo.addColorStop(1, 'rgba(74, 222, 128, 0)');
    ctx.fillStyle = healHalo;
    ctx.beginPath();
    ctx.arc(0, -6, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Co-op partner glowing team ring & beacon
  if (isRemote) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.ellipse(0, 12, 17, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.14;
    ctx.fill();
    ctx.restore();
  }

  const item = equippedItemId ? SURVIVAL_ITEMS[equippedItemId] : undefined;
  const slashColor =
    item?.toolKind === 'sword' && item.accentColor
      ? item.accentColor
      : item?.toolKind === 'pickaxe' || item?.toolKind === 'axe'
        ? '#FDE68A'
        : item?.color ?? '#38BDF8';

  // Multi-layer luminous weapon/tool cleave arc when swinging
  if (isSwinging) {
    const fade = Math.max(0, 1 - swingProgress * 0.82);
    const startA = -1.25 + swingProgress * 0.7;
    const endA = -0.3 + swingProgress * 1.72;
    const arcR = item?.toolKind === 'sword' ? 38 : 31;

    ctx.save();
    ctx.rotate(facing);
    ctx.strokeStyle = slashColor;
    ctx.globalAlpha = 0.28 * fade;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, arcR, startA, endA);
    ctx.stroke();

    ctx.strokeStyle = slashColor;
    ctx.globalAlpha = 0.8 * fade;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.arc(0, 0, arcR, startA + 0.18, endA);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = 0.96 * fade;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, arcR + 1, Math.max(startA, endA - 0.55), endA);
    ctx.stroke();

    const tipX = Math.cos(endA) * (arcR + 1);
    const tipY = Math.sin(endA) * (arcR + 1);
    ctx.fillStyle = '#FEF9C3';
    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 4.2 * fade + 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.translate(0, bob + munch * 0.4);

  // Handheld torch warm firelight when holding a torch!
  if (equippedItemId === 'torch' || equippedItemId === 'campfire') {
    const flick = 0.88 + Math.sin(timeSec * 14) * 0.12;
    const dir = Math.cos(facing) < -0.05 ? -1 : 1;
    const tx = dir * 16;
    const ty = -10;
    const glow = ctx.createRadialGradient(tx, ty, 2, tx, ty, 44 * flick);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
    glow.addColorStop(0.45, 'rgba(249, 115, 22, 0.18)');
    glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(tx, ty, 44 * flick, 0, Math.PI * 2);
    ctx.fill();
  }

  // HD-2D Pixel Art Armored Hero Sprite (dynamically matches all 5 armor tiers!)
  const heroSprite = getSprite(getHeroSpriteKey(armorDefense));
  const facingLeft = Math.cos(facing) < -0.05;
  const walkTilt = Math.sin(walkPhase) * 0.055;
  const swingTilt = isSwinging ? Math.sin(swingProgress * Math.PI) * (facingLeft ? -0.19 : 0.19) : 0;

  if (heroSprite) {
    const drawH = 54;
    const aspect = heroSprite.naturalWidth / heroSprite.naturalHeight;
    const drawW = drawH * aspect;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(0, 12);
    ctx.rotate(walkTilt + swingTilt);
    ctx.scale((facingLeft ? -1 : 1) * (1 + strideStretch), 1 - strideStretch + breath + (isEating ? Math.abs(munch) * 0.025 : 0));
    ctx.drawImage(heroSprite, -drawW / 2, -drawH + 2, drawW, drawH);
    ctx.restore();
  } else {
    // Crisp fallback silhouette while PNG loads
    ctx.fillStyle = color;
    ctx.strokeStyle = '#121018';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-10, -14, 20, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F3CFAF';
    ctx.beginPath();
    ctx.arc(0, -18, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Live Eating Food Animation (lifts held food sprite to mouth with cheerful munch bob!)
  if (isEating && eatItemId) {
    const dir = facingLeft ? -1 : 1;
    const foodKey = getFoodSpriteKey(eatItemId);
    const foodSprite = foodKey ? getSprite(foodKey) : null;
    const liftY = -20 + Math.sin(eatAnimTimer * 26) * 3.5;
    const liftX = dir * (11 + Math.cos(eatAnimTimer * 26) * 1.8);
    ctx.save();
    ctx.translate(liftX, liftY);
    ctx.rotate(dir * (-0.3 + Math.sin(eatAnimTimer * 22) * 0.25));
    if (foodSprite) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(foodSprite, -11, -11, 22, 22);
    } else {
      const fDef = SURVIVAL_ITEMS[eatItemId];
      ctx.fillStyle = fDef?.color ?? '#E11D48';
      ctx.strokeStyle = '#141112';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // Articulated tool / weapon / torch held in hand!
    const showToolOverlay =
      isSwinging ||
      (item &&
        (item.toolKind === 'pickaxe' ||
          item.toolKind === 'axe' ||
          item.toolKind === 'bow' ||
          item.toolKind === 'sword' ||
          equippedItemId === 'torch'));
    if (showToolOverlay) {
      const eased = 1 - Math.pow(1 - swingProgress, 2.3);
      const idleSway = Math.sin(timeSec * 3.2) * 0.06;
      const swingAngle = isSwinging ? -1.35 + eased * 2.65 : 0.36 + idleSway;

      ctx.save();
      ctx.translate(0, -4);
      ctx.rotate(facing + swingAngle);

      if (equippedItemId === 'torch' && !isSwinging) {
        ctx.fillStyle = '#7A4C2B';
        ctx.strokeStyle = '#141112';
        ctx.lineWidth = 1.3;
        ctx.fillRect(10, -2, 13, 4);
        ctx.strokeRect(10, -2, 13, 4);
        const fl = Math.sin(timeSec * 16) * 1.5;
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(24, fl * 0.4, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(24, fl * 0.2, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (item?.toolKind === 'pickaxe' || item?.toolKind === 'axe') {
        ctx.fillStyle = '#7A4C2B';
        ctx.strokeStyle = '#18110C';
        ctx.lineWidth = 1.2;
        ctx.fillRect(10, -2, 16, 4);
        ctx.strokeRect(10, -2, 16, 4);

        const headGrad = ctx.createLinearGradient(20, -10, 29, 10);
        headGrad.addColorStop(0, item.accentColor || '#F8FAFC');
        headGrad.addColorStop(1, item.color);
        ctx.fillStyle = headGrad;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.4;
        if (item.toolKind === 'pickaxe') {
          ctx.beginPath();
          ctx.moveTo(22, -11);
          ctx.quadraticCurveTo(30.5, 0, 22, 11);
          ctx.lineTo(18.5, 7.5);
          ctx.quadraticCurveTo(24.5, 0, 18.5, -7.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(20, -2);
          ctx.quadraticCurveTo(28, -11, 29, -2);
          ctx.quadraticCurveTo(29, 7, 21, 9);
          ctx.lineTo(20, 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (item?.toolKind === 'bow') {
        const pull = isSwinging ? Math.sin(swingProgress * Math.PI) * 5 : 0;
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(13, 0, 10.5, -1.15, 1.15);
        ctx.stroke();
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(13 + Math.cos(-1.15) * 10.5, Math.sin(-1.15) * 10.5);
        ctx.lineTo(14 - pull, 0);
        ctx.lineTo(13 + Math.cos(1.15) * 10.5, Math.sin(1.15) * 10.5);
        ctx.stroke();
      } else if (item?.toolKind === 'sword' || isSwinging) {
        const bladeBase = item?.color ?? (armorDefense >= 12 ? '#F97316' : '#38BDF8');
        const bladeEdge = item?.accentColor ?? '#FEF08A';
        // Hilt & brass crossguard
        ctx.fillStyle = '#6E3B1B';
        ctx.fillRect(9, -1.8, 6, 3.6);
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.roundRect(14, -5.5, 3, 11, 1);
        ctx.fill();
        // Tapered gleaming blade
        const bladeGrad = ctx.createLinearGradient(16, -3, 39, 3);
        bladeGrad.addColorStop(0, '#FFFFFF');
        bladeGrad.addColorStop(0.5, bladeEdge);
        bladeGrad.addColorStop(1, bladeBase);
        ctx.fillStyle = bladeGrad;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(16.5, -2.8);
        ctx.lineTo(32, -2.2);
        ctx.lineTo(39, 0);
        ctx.lineTo(32, 2.2);
        ctx.lineTo(16.5, 2.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.restore();

  // Crisp co-op partner banner + mini HP bar
  if (isRemote && name) {
    ctx.save();
    ctx.font = '700 11px "Plus Jakarta Sans", "Tajawal", sans-serif';
    const w = Math.max(54, ctx.measureText(name).width + 18);
    ctx.fillStyle = 'rgba(14, 18, 22, 0.92)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 58, w, remoteHpRatio !== undefined ? 25 : 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FBF6EA';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, x, y - 48);
    if (remoteHpRatio !== undefined) {
      const bw = w - 12;
      ctx.fillStyle = '#261414';
      ctx.fillRect(x - bw / 2, y - 38.5, bw, 3.5);
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(x - bw / 2, y - 38.5, bw * Math.max(0, Math.min(1, remoteHpRatio)), 3.5);
    }
    ctx.restore();
  }
}
