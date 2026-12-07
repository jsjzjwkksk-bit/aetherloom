// Zero-GC fixed-capacity ring buffers for particles and floating combat text

export type ParticleShape = 'circle' | 'spark' | 'ring' | 'shard' | 'leaf';

export interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  drag: number;
  color: string;
  shape: ParticleShape;
  rot: number;
  vrot: number;
  gravity: number;
}

export interface FloaterSlot {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export class ParticlePool {
  public readonly items: ParticleSlot[];
  private cursor = 0;

  constructor(capacity = 320) {
    this.items = new Array<ParticleSlot>(capacity);
    for (let i = 0; i < capacity; i++) {
      this.items[i] = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        life: 0,
        maxLife: 0.4,
        drag: 0.92,
        color: '#F59E0B',
        shape: 'circle',
        rot: 0,
        vrot: 0,
        gravity: 0,
      };
    }
  }

  public clear(): void {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
  }

  public spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    shape: ParticleShape = 'circle',
    drag = 0.92,
    gravity = 0,
  ): void {
    const slot = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.size = size;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.drag = drag;
    slot.color = color;
    slot.shape = shape;
    slot.rot = Math.random() * Math.PI * 2;
    slot.vrot = shape === 'shard' ? (Math.random() - 0.5) * 14 : shape === 'leaf' ? (Math.random() - 0.5) * 5 : 0;
    slot.gravity = gravity;
  }

  public burst(
    x: number,
    y: number,
    count: number,
    speedMin: number,
    speedMax: number,
    color: string,
    sizeMin = 2.5,
    sizeMax = 5.5,
    lifeMin = 0.22,
    lifeMax = 0.48,
    shape: ParticleShape = 'circle',
    gravity = 0,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      const size = sizeMin + Math.random() * (sizeMax - sizeMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.spawn(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, size, life, color, shape, 0.92, gravity);
    }
  }

  public directionalBurst(
    x: number,
    y: number,
    baseAngle: number,
    spread: number,
    count: number,
    speedMin: number,
    speedMax: number,
    color: string,
    shape: ParticleShape = 'spark',
    gravity = 0,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * spread;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      this.spawn(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        2.5 + Math.random() * 3.5,
        0.22 + Math.random() * 0.28,
        color,
        shape,
        0.9,
        gravity,
      );
    }
  }

  public update(dt: number): void {
    const dampStep = Math.pow(0.92, dt * 60);
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      if (p.gravity !== 0) {
        p.vy += p.gravity * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      const drag = p.drag === 0.92 ? dampStep : Math.pow(p.drag, dt * 60);
      p.vx *= drag;
      p.vy *= drag;
    }
  }
}

export class FloaterPool {
  public readonly items: FloaterSlot[];
  private cursor = 0;

  constructor(capacity = 32) {
    this.items = new Array<FloaterSlot>(capacity);
    for (let i = 0; i < capacity; i++) {
      this.items[i] = {
        active: false,
        x: 0,
        y: 0,
        vy: -42,
        text: '',
        color: '#FDE68A',
        life: 0,
        maxLife: 0.75,
        scale: 1,
      };
    }
  }

  public clear(): void {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
  }

  public spawn(x: number, y: number, text: string, color = '#FDE68A', scale = 1): void {
    const slot = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vy = -48;
    slot.text = text;
    slot.color = color;
    slot.life = 0;
    slot.maxLife = 0.78;
    slot.scale = scale;
  }

  public update(dt: number): void {
    for (let i = 0; i < this.items.length; i++) {
      const f = this.items[i];
      if (!f.active) continue;
      f.life += dt;
      if (f.life >= f.maxLife) {
        f.active = false;
        continue;
      }
      f.y += f.vy * dt;
      f.vy *= Math.pow(0.94, dt * 60);
    }
  }
}
